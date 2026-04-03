import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createServer, Server as HttpServer } from 'http';
import { AddressInfo } from 'net';
import { Server } from 'socket.io';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import { registerIo } from '../server/socket/ioServer';
import { ClientToServerEvents, ServerToClientEvents } from '../lib/socket/contracts';
import { GAME_CONFIG } from '../lib/utils/config';
import { ClientRoomState } from '../types/client';

const cfg = GAME_CONFIG as unknown as {
  bidTimeoutSeconds: number;
  playTimeoutSeconds: number;
  disconnectGraceSeconds: number;
  roomPersistenceTtlHours: number;
};

function onceEvent<T>(socket: ClientSocket, event: string, timeoutMs = 10000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Timeout waiting ${event}`)), timeoutMs);
    socket.once(event, (payload: T) => {
      clearTimeout(timeout);
      resolve(payload);
    });
  });
}

function connect(baseUrl: string): ClientSocket<ServerToClientEvents, ClientToServerEvents> {
  return ioClient(baseUrl, { transports: ['websocket'] });
}

async function createThreePlayers(baseUrl: string) {
  const s1 = connect(baseUrl);
  const s2 = connect(baseUrl);
  const s3 = connect(baseUrl);

  s1.emit('room:create', { playerName: 'A', sessionId: 'x1' });
  const st1 = await onceEvent<ClientRoomState>(s1, 'room:state');
  const roomId = st1.roomId;

  s2.emit('room:join', { roomCodeOrId: roomId, playerName: 'B', sessionId: 'x2' });
  const st2 = await onceEvent<ClientRoomState>(s2, 'room:state');

  s3.emit('room:join', { roomCodeOrId: roomId, playerName: 'C', sessionId: 'x3' });
  const st3 = await onceEvent<ClientRoomState>(s3, 'room:state');

  const p1 = st1.match.players.find((p) => p.sessionId === 'x1')!;
  const p2 = st2.match.players.find((p) => p.sessionId === 'x2')!;
  const p3 = st3.match.players.find((p) => p.sessionId === 'x3')!;

  return { s1, s2, s3, roomId, p1, p2, p3 };
}

describe('socket lifecycle hardening', () => {
  let httpServer: HttpServer;
  let io: Server<ClientToServerEvents, ServerToClientEvents>;
  let baseUrl = '';
  let sockets: ClientSocket[] = [];

  beforeEach(async () => {
    cfg.bidTimeoutSeconds = 1;
    cfg.playTimeoutSeconds = 1;
    cfg.disconnectGraceSeconds = 1;

    httpServer = createServer();
    io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, { cors: { origin: '*' } });
    registerIo(io);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    await Promise.all(sockets.map((s) => new Promise<void>((r) => { s.close(); r(); })));
    io.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  });

  it('emits match-start lifecycle sequence in order', async () => {
    const { s1, s2, s3, roomId, p1, p2, p3 } = await createThreePlayers(baseUrl);
    sockets = [s1, s2, s3];

    const events: string[] = [];
    s1.on('starter:draw', () => events.push('starter:draw'));
    s1.on('match:started', () => events.push('match:started'));
    s1.on('round:started', () => events.push('round:started'));

    s1.emit('player:ready', { roomId, playerId: p1.id, ready: true });
    s2.emit('player:ready', { roomId, playerId: p2.id, ready: true });
    s3.emit('player:ready', { roomId, playerId: p3.id, ready: true });

    await onceEvent(s1, 'round:started');
    expect(events).toEqual(['starter:draw', 'match:started', 'round:started']);
  });

  it('timeout auto-bid advances to playing phase', async () => {
    const { s1, s2, s3, roomId, p1, p2, p3 } = await createThreePlayers(baseUrl);
    sockets = [s1, s2, s3];

    let playingStarted = false;
    s1.on('phase:playing_started', () => {
      playingStarted = true;
    });

    s1.emit('player:ready', { roomId, playerId: p1.id, ready: true });
    s2.emit('player:ready', { roomId, playerId: p2.id, ready: true });
    s3.emit('player:ready', { roomId, playerId: p3.id, ready: true });

    await new Promise((resolve) => setTimeout(resolve, 3800));
    expect(playingStarted).toBe(true);
  }, 15000);

  it('timeout auto-play advances trick resolution', async () => {
    const { s1, s2, s3, roomId, p1, p2, p3 } = await createThreePlayers(baseUrl);
    sockets = [s1, s2, s3];

    let trickResolved = false;
    s1.on('trick:resolved', () => {
      trickResolved = true;
    });

    s1.emit('player:ready', { roomId, playerId: p1.id, ready: true });
    s2.emit('player:ready', { roomId, playerId: p2.id, ready: true });
    s3.emit('player:ready', { roomId, playerId: p3.id, ready: true });

    await new Promise((resolve) => setTimeout(resolve, 8000));
    expect(trickResolved).toBe(true);
  }, 15000);

  it('emits trick->round->finish lifecycle and supports immediate rematch', async () => {
    const { s1, s2, s3, roomId, p1, p2, p3 } = await createThreePlayers(baseUrl);
    sockets = [s1, s2, s3];

    const lifecycle: string[] = [];
    s1.on('trick:resolved', () => lifecycle.push('trick:resolved'));
    s1.on('round:scored', () => lifecycle.push('round:scored'));
    s1.on('match:finished', () => lifecycle.push('match:finished'));

    const players = new Map([
      [s1, p1.id],
      [s2, p2.id],
      [s3, p3.id]
    ]);

    for (const socket of [s1, s2, s3]) {
      socket.on('bid:requested', (payload) => {
        const myId = players.get(socket)!;
        if (payload.playerId === myId) {
          socket.emit('bid:submit', { roomId, playerId: myId, bid: payload.options[0] });
        }
      });
      socket.on('move:requested', (payload) => {
        const myId = players.get(socket)!;
        if (payload.playerId === myId) {
          socket.emit('move:play', { roomId, playerId: myId, dominoId: payload.legalDominoIds[0] });
        }
      });
    }

    s1.emit('player:ready', { roomId, playerId: p1.id, ready: true });
    s2.emit('player:ready', { roomId, playerId: p2.id, ready: true });
    s3.emit('player:ready', { roomId, playerId: p3.id, ready: true });

    const finished = await onceEvent<{ roomId: string; winners: string[] }>(s1, 'match:finished', 20000);
    expect(finished.roomId).toBe(roomId);
    expect(lifecycle).toContain('trick:resolved');
    expect(lifecycle).toContain('round:scored');
    expect(lifecycle.at(-1)).toBe('match:finished');

    s1.emit('match:rematch', { roomId, playerId: p1.id });
    const rematchStart = await onceEvent<{ roomId: string; roundNumber: number }>(s1, 'round:started');
    expect(rematchStart.roundNumber).toBeGreaterThan(0);
  });

  it('disconnected auto-play player does not stall game flow and reconnect restores state', async () => {
    const { s1, s2, s3, roomId, p1, p2, p3 } = await createThreePlayers(baseUrl);
    sockets = [s1, s2, s3];

    const players = new Map([
      [s1, p1.id],
      [s2, p2.id],
      [s3, p3.id]
    ]);

    for (const socket of [s1, s2, s3]) {
      socket.on('bid:requested', (payload) => {
        const myId = players.get(socket)!;
        if (payload.playerId === myId) {
          socket.emit('bid:submit', { roomId, playerId: myId, bid: payload.options[0] });
        }
      });
      socket.on('move:requested', (payload) => {
        const myId = players.get(socket)!;
        if (payload.playerId === myId) {
          socket.emit('move:play', { roomId, playerId: myId, dominoId: payload.legalDominoIds[0] });
        }
      });
    }

    s1.emit('player:ready', { roomId, playerId: p1.id, ready: true });
    s2.emit('player:ready', { roomId, playerId: p2.id, ready: true });
    s3.emit('player:ready', { roomId, playerId: p3.id, ready: true });
    await onceEvent(s1, 'round:started');

    const disconnected = onceEvent<{ roomId: string; playerId: string }>(s1, 'player:disconnected');
    s2.close();
    const discPayload = await disconnected;
    expect(discPayload.playerId).toBe(p2.id);

    const trickResolved = onceEvent(s1, 'trick:resolved', 10000);
    await trickResolved;

    await new Promise((resolve) => setTimeout(resolve, 2200));
    const stateAfter = await onceEvent<ClientRoomState>(s1, 'room:state');
    const autoPlayer = stateAfter.match.players.find((p) => p.id === p2.id)!;
    expect(autoPlayer.autoPlay).toBe(true);

    const s2b = connect(baseUrl);
    sockets.push(s2b);
    s2b.emit('player:reconnect', { roomId, sessionId: 'x2' });
    const reconnected = await onceEvent<{ roomId: string; playerId: string }>(s1, 'player:reconnected');
    expect(reconnected.playerId).toBe(p2.id);

    const restored = await onceEvent<ClientRoomState>(s2b, 'room:state');
    const restoredPlayer = restored.match.players.find((p) => p.id === p2.id)!;
    expect(restoredPlayer.connected).toBe(true);
    expect(restoredPlayer.autoPlay).toBe(false);
  }, 15000);
});
