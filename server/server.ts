import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { RoomManager } from './rooms'; // Import our new room manager

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
    cors: { origin: "http://localhost:5173", methods: ["GET", "POST"] }
});

const roomManager = new RoomManager();

io.on('connection', (socket) => {
    // Default room fallback if none specified
    let currentRoom = 'default-lobby';

    console.log(`👤 User connected: ${socket.id}`);
    // 🔥 NEW: Assign a random color to this user session
    const userColor = '#' + Math.floor(Math.random()*16777215).toString(16);
    socket.emit('assign_color', userColor);

    // 🔥 NEW: Listen for mouse movements and broadcast them with the user's tracking color
    socket.on('mouse_move', (coords: { x: number, y: number }) => {
        socket.to(currentRoom).emit('user_cursor', {
            id: socket.id,
            x: coords.x,
            y: coords.y,
            color: userColor,
            name: `User-${socket.id.substring(0, 4)}` // Simple unique name from socket ID
        });
    });

    // 🔥 NEW: Broadcast when a user disconnects so others can clean up their cursor tag
    socket.on('disconnect', () => {
        io.to(currentRoom).emit('user_left', socket.id);
        console.log(`❌ User disconnected: ${socket.id}`);
        const activeUsersInRoom = io.sockets.adapter.rooms.get(currentRoom)?.size || 0;
        roomManager.cleanEmptyRoom(currentRoom, activeUsersInRoom);
    });

    // 🔥 NEW: Listen for a user asking to join a specific room
    socket.on('join_room', (roomName: string) => {
        // Step out of the previous default room
        socket.leave(currentRoom);
        
        currentRoom = roomName;
        socket.join(currentRoom); // Drop the user into the isolated room channel
        
        console.log(`🚪 User ${socket.id} joined room: ${currentRoom}`);

        // Get or build the memory state for just this specific room
        const roomState = roomManager.getOrCreateRoom(currentRoom);
        
        // Send historical lines belonging ONLY to this specific room
        socket.emit('canvas_history', roomState.getHistory());
    });

    socket.on('draw_stroke', (strokeData) => {
        const roomState = roomManager.getOrCreateRoom(currentRoom);
        roomState.addStroke(strokeData);
        
        // 🔥 CHANGED: 'to(currentRoom)' ensures only people in this room get the live update
        socket.to(currentRoom).emit('receive_stroke', strokeData);
    });

    socket.on('clear_canvas', () => {
        const roomState = roomManager.getOrCreateRoom(currentRoom);
        roomState.clearHistory();
        io.to(currentRoom).emit('clear_canvas');
    });
    // 🔥 NEW: Instantly bounce drawing segments to others in the room
    socket.on('draw_stream', (segmentData) => {
        socket.to(currentRoom).emit('receive_stream', segmentData);
    });

    // Replace your old undo_stroke with this:
    socket.on('undo_stroke', () => {
        const roomState = roomManager.getOrCreateRoom(currentRoom);
        // Attempt to undo. If successful, broadcast the new board to everyone.
        if (roomState.undoUserStroke(socket.id)) {
            io.to(currentRoom).emit('canvas_history', roomState.getHistory());
        }
    });

    // Add this right below it:
    socket.on('redo_stroke', () => {
        const roomState = roomManager.getOrCreateRoom(currentRoom);
        // Attempt to redo. If successful, broadcast the new board to everyone.
        if (roomState.redoUserStroke(socket.id)) {
            io.to(currentRoom).emit('canvas_history', roomState.getHistory());
        }
    });
    socket.on('disconnect', () => {
        console.log(`❌ User disconnected: ${socket.id}`);
        const activeUsersInRoom = io.sockets.adapter.rooms.get(currentRoom)?.size || 0;
        roomManager.cleanEmptyRoom(currentRoom, activeUsersInRoom);
    });
});

const PORT = 3000;
httpServer.listen(PORT, () => {
    console.log(`🚀 Mailman Server is running smoothly on http://localhost:${PORT}`);
});