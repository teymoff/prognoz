import { GAME_CONFIG } from '../../lib/utils/config';
import { Room } from '../../types/game';
import { InMemoryRoomPersistence, RoomPersistence } from '../../lib/rooms/persistence';

export class RoomStore {
  private rooms = new Map<string, Room>();
  private persistence: RoomPersistence;

  constructor(persistence: RoomPersistence = new InMemoryRoomPersistence()) {
    this.persistence = persistence;
  }

  all(): Room[] {
    return [...this.rooms.values()];
  }

  get(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  listByCode(code: string): Room | undefined {
    return [...this.rooms.values()].find((room) => room.code === code.toUpperCase());
  }

  async upsert(room: Room): Promise<void> {
    room.updatedAt = Date.now();
    room.match.updatedAt = Date.now();
    this.rooms.set(room.roomId, room);
    await this.persistence.save(room);
  }

  async hydrate(roomId: string): Promise<Room | null> {
    const fromMemory = this.rooms.get(roomId);
    if (fromMemory) return fromMemory;

    const loaded = await this.persistence.load(roomId);
    if (!loaded) return null;

    const ageMs = Date.now() - loaded.updatedAt;
    const ttlMs = GAME_CONFIG.roomPersistenceTtlHours * 3600 * 1000;
    if (ageMs > ttlMs) {
      await this.persistence.delete(roomId);
      return null;
    }

    this.rooms.set(roomId, loaded);
    return loaded;
  }
}
