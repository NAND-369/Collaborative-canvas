import { CanvasManager } from './canvas';
import { socket } from './websocket';

document.addEventListener('DOMContentLoaded', () => {
    const canvasManager = new CanvasManager('drawingCanvas');
    
    // Check the address bar to see if there's a custom room code like "?room=game-night"
    const urlParams = new URLSearchParams(window.location.search);
    const roomName = urlParams.get('room') || 'public-lobby';

    // Tell our server to join this specific room right away!
    socket.emit('join_room', roomName);
    
    console.log(`Canvas initialized inside room: ${roomName}`);
});