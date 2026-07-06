import { DrawingStateManager } from './drawing-state';

export class RoomManager {
    // A map where the Key is the room name string, and the Value is its unique drawing history memory bank
    private rooms: Map<string, DrawingStateManager> = new Map();

    // Get an existing room's state, or create a brand new one if it doesn't exist yet
    public getOrCreateRoom(roomName: string): DrawingStateManager {
        if (!this.rooms.has(roomName)) {
            this.rooms.set(roomName, new DrawingStateManager());
            console.log(`🏠 Created a brand new room: ${roomName}`);
        }
        return this.rooms.get(roomName)!;
    }

    // Clean up empty rooms to prevent saving empty memory blocks
    public cleanEmptyRoom(roomName: string, activeUserCount: number): void {
        if (activeUserCount === 0 && this.rooms.has(roomName)) {
            this.rooms.delete(roomName);
            console.log(`🗑️ Room ${roomName} is empty. Closed it to save memory.`);
        }
    }
}