import { Room } from '../../types/game';

export interface RoomPersistence {
  save(room: Room): Promise<void>;
  load(roomId: string): Promise<Room | null>;
  delete(roomId: string): Promise<void>;
}

export class InMemoryRoomPersistence implements RoomPersistence {
  private storage = new Map<string, Room>();

  async save(room: Room): Promise<void> {
    this.storage.set(room.roomId, structuredClone(room));
  }

  async load(roomId: string): Promise<Room | null> {
    return this.storage.get(roomId) ? structuredClone(this.storage.get(roomId) as Room) : null;
  }

  async delete(roomId: string): Promise<void> {
    this.storage.delete(roomId);
  }
}
