import { Stroke } from '../client/canvas';

export class DrawingStateManager {
    private canvasHistory: Stroke[] = [];
    private redoStack: Stroke[] = [];

    public addStroke(stroke: Stroke): void {
        this.canvasHistory.push(stroke);
        
        // If a user draws a brand new line, we must clear THEIR redo stack 
        // (You can't redo an old action if you just created a new timeline)
        this.redoStack = this.redoStack.filter(s => s.userId !== stroke.userId);
    }

    public getHistory(): Stroke[] {
        return this.canvasHistory;
    }

    public clearHistory(): void {
        this.canvasHistory = [];
        this.redoStack = [];
    }

    // 🔥 NEW: Find and remove ONLY the last stroke drawn by this specific user
    public undoUserStroke(userId: string): boolean {
        for (let i = this.canvasHistory.length - 1; i >= 0; i--) {
            if (this.canvasHistory[i].userId === userId) {
                // Remove it from history and push it to the redo stack
                const undoneStroke = this.canvasHistory.splice(i, 1)[0];
                this.redoStack.push(undoneStroke);
                return true; // Successfully found and undid a stroke
            }
        }
        return false; // This user has no strokes left to undo
    }

    // 🔥 NEW: Find the last undone stroke by this user and put it back
    public redoUserStroke(userId: string): boolean {
        for (let i = this.redoStack.length - 1; i >= 0; i--) {
            if (this.redoStack[i].userId === userId) {
                const redoneStroke = this.redoStack.splice(i, 1)[0];
                this.canvasHistory.push(redoneStroke);
                return true;
            }
        }
        return false;
    }
}