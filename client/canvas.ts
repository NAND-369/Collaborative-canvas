import { socket, setupSocketListeners } from './websocket';
// Define our data structures
export interface Point { x: number; y: number; }
export interface Stroke {
    id: string;
    userId:string;
    color: string;
    width: number;
    points: Point[];
}

export class CanvasManager {
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private isDrawing: boolean = false;
    
    // State: This is the "Data First" approach!
    private currentStroke: Stroke | null = null;
    private strokes: Stroke[] = [];

    
    // UI State
    private currentColor: string = '#000000';
    private currentWidth: number = 5;
    private isEraser = false; // Tracks if we are drawing or erasing
    private remoteCursors: Map<string, HTMLElement> = new Map();
    private myColor: string = '#000000';

    constructor(canvasId: string) {
        this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;
        this.ctx = this.canvas.getContext('2d')!;
        
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        
        this.setupToolbar();
        this.setupEventListeners();

        // ADD THIS: Listen for other people drawing!
        // Update this block in your constructor to pass the second callback
        // Look for this block in your constructor and update it:
        setupSocketListeners(
            (incomingStroke) => { this.strokes.push(incomingStroke); this.render(); },
            (history) => { this.strokes = history; this.render(); },
            () => { this.strokes = []; this.render(); },
            (segment) => {
                this.ctx.beginPath();
                this.ctx.strokeStyle = segment.color;
                this.ctx.lineWidth = segment.width;
                this.ctx.lineCap = 'round';
                this.ctx.moveTo(segment.x0, segment.y0);
                this.ctx.lineTo(segment.x1, segment.y1);
                this.ctx.stroke();
            },
            // 🔥 NEW: Handle incoming remote cursor positions
            (cursorData) => {
                this.updateRemoteCursor(cursorData);
            },
            // 🔥 NEW: Remove cursor element when a user leaves
            (userId) => {
                const cursorEl = this.remoteCursors.get(userId);
                if (cursorEl) {
                    cursorEl.remove();
                    this.remoteCursors.delete(userId);
                }
            }
        );

        // 🔥 NEW: Listen for the server assigning our local track color
        socket.on('assign_color', (color: string) => {
            this.myColor = color;
            const colorPicker = document.getElementById('colorPicker') as HTMLInputElement;
            if (colorPicker) colorPicker.value = color; // Sync picker default
            this.currentColor = color;
        });
    }

    private resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.render(); // Redraw our data when the screen changes
    }

    private setupToolbar() {
        const colorPicker = document.getElementById('colorPicker') as HTMLInputElement;
        const brushSize = document.getElementById('brushSize') as HTMLInputElement;
        const clearBtn = document.getElementById('clearBtn') as HTMLButtonElement;
        const undoBtn = document.getElementById('undoBtn') as HTMLButtonElement;
        const eraserBtn = document.getElementById('eraserBtn') as HTMLButtonElement;
        const redoBtn = document.getElementById('redoBtn') as HTMLButtonElement;
        
        redoBtn.addEventListener('click', () => {
            socket.emit('redo_stroke');
        });
        
        eraserBtn.addEventListener('click', () => {
            this.isEraser = !this.isEraser;
            eraserBtn.style.backgroundColor = this.isEraser ? '#ddd' : ''; // Highlight button when active
        });

        // If user picks a new color, turn off the eraser automatically
        colorPicker.addEventListener('input', (e) => {
            this.currentColor = (e.target as HTMLInputElement).value;
            this.isEraser = false;
            eraserBtn.style.backgroundColor = '';
        });

        colorPicker.addEventListener('input', (e) => {
            this.currentColor = (e.target as HTMLInputElement).value;
        });

        brushSize.addEventListener('input', (e) => {
            this.currentWidth = parseInt((e.target as HTMLInputElement).value);
        });

        // 🔥 NEW: Clear Button Click
        clearBtn.addEventListener('click', () => {
            socket.emit('clear_canvas');
        });

        // 🔥 NEW: Undo Button Click
        undoBtn.addEventListener('click', () => {
            socket.emit('undo_stroke');
        });
    }

    private setupEventListeners() {
        // Using pointer events so it works on mouse AND mobile touch screens
        this.canvas.addEventListener('pointerdown', this.onPointerDown.bind(this));
        this.canvas.addEventListener('pointermove', this.onPointerMove.bind(this));
        // Attach pointerup to the window so drawing stops even if they drag off-screen
        window.addEventListener('pointerup', this.onPointerUp.bind(this)); 
        // Add this right next to your pointerdown/move/up listeners:
        this.canvas.addEventListener('pointermove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            // Broadcast our mouse position to everyone else
            socket.emit('mouse_move', { x, y });
        });
    }

    private onPointerDown(e: PointerEvent) {
        this.isDrawing = true;

        // 🔥 FIX: Calculate the exact x and y where the click happened
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        // Start a brand new stroke object
        this.currentStroke = {
            id: Math.random().toString(36).substring(2, 10), // Random unique stroke ID
            userId: socket.id || 'unknown',                  // Stamp it with our user ID
            points: [{ x, y }],
            color: this.isEraser ? '#FFFFFF' : this.currentColor,
            width: this.currentWidth
        };
    }
    private onPointerMove(e: PointerEvent) {
        if (!this.isDrawing || !this.currentStroke) return;

        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        // Get the previous point so we can draw a line segment
        const points = this.currentStroke.points;
        const prevPoint = points[points.length - 1];

        this.currentStroke.points.push({ x, y });
        
        // 🔥 NEW: Stream this exact segment to the server immediately!
        socket.emit('draw_stream', {
            x0: prevPoint.x,
            y0: prevPoint.y,
            x1: x,
            y1: y,
            color: this.isEraser ? '#FFFFFF' : this.currentColor, // White for eraser
            width: this.currentWidth
        });

        this.render();
    }
    private onPointerUp() {
        if (this.isDrawing && this.currentStroke) {
            this.strokes.push(this.currentStroke);
            
            // ADD THIS: Send our finished stroke to the server!
            socket.emit('draw_stroke', this.currentStroke);
            
            this.currentStroke = null;
            this.isDrawing = false;
            this.render();
        }
    }

    private render() {
        // 1. Wipe the entire canvas clean
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // 2. Redraw every saved stroke from history
        this.strokes.forEach(stroke => this.drawStroke(stroke));
        
        // 3. Draw the stroke the user is currently drawing
        if (this.currentStroke) {
            this.drawStroke(this.currentStroke);
        }
    }

    private drawStroke(stroke: Stroke) {
        if (stroke.points.length === 0) return;
        
        this.ctx.beginPath();
        this.ctx.strokeStyle = stroke.color;
        this.ctx.lineWidth = stroke.width;
        this.ctx.lineCap = 'round'; // Makes the lines smooth instead of blocky
        this.ctx.lineJoin = 'round';

        this.ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        
        for (let i = 1; i < stroke.points.length; i++) {
            this.ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        
        this.ctx.stroke();
    }
    private updateRemoteCursor(data: { id: string, x: number, y: number, color: string, name: string }) {
        let cursorEl = this.remoteCursors.get(data.id);

        // If this user doesn't have an HTML element on our screen yet, create it!
        if (!cursorEl) {
            cursorEl = document.createElement('div');
            cursorEl.className = 'remote-cursor';
            
            const pointer = document.createElement('div');
            pointer.className = 'cursor-pointer';
            pointer.style.borderTopColor = data.color; // Give it their color
            
            const label = document.createElement('div');
            label.className = 'cursor-label';
            label.style.backgroundColor = data.color;
            label.innerText = data.name;
            
            cursorEl.appendChild(pointer);
            cursorEl.appendChild(label);
            document.body.appendChild(cursorEl);
            
            this.remoteCursors.set(data.id, cursorEl);
        }

        // Position the custom cursor relative to the viewport/canvas bounds
        const rect = this.canvas.getBoundingClientRect();
        cursorEl.style.left = `${rect.left + data.x}px`;
        cursorEl.style.top = `${rect.top + data.y}px`;
    }
}