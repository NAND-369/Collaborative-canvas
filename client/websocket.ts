import { io } from 'socket.io-client';
import { Stroke } from './canvas'; // We will import the Stroke type from our canvas

// Connect directly to our backend mailman server on port 3000
export const socket = io('http://localhost:3000');

socket.on('connect', () => {
    console.log(`✅ Connected to server! My ID is: ${socket.id}`);
});

// We will export a function that the Canvas can use to listen for new strokes
export function setupSocketListeners(
    onReceiveStroke: (stroke: Stroke) => void,
    onReceiveHistory: (history: Stroke[]) => void,
    onClearCanvas: () => void,
    onReceiveStream: (segmentData: any) => void,
    onUserCursor: (cursorData: any) => void, // 🔥 NEW: 5th callback
    onUserLeft: (userId: string) => void     // 🔥 NEW: 6th callback
) {
    socket.on('receive_stroke', (strokeData: Stroke) => {
        onReceiveStroke(strokeData);
    });
    socket.on('canvas_history', (history: Stroke[]) => {
        onReceiveHistory(history);
    });
    socket.on('clear_canvas', () => {
        onClearCanvas();
    });
    socket.on('receive_stream', (segmentData) => {
        onReceiveStream(segmentData);
    });
    // 🔥 NEW: Listen for cursor updates
    socket.on('user_cursor', (cursorData) => {
        onUserCursor(cursorData);
    });
    // 🔥 NEW: Listen for user departures
    socket.on('user_left', (userId) => {
        onUserLeft(userId);
    });
}