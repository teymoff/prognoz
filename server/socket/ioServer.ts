import { Server } from 'socket.io';
import { createRoom, getBidOptions, joinRoom, maybeStartMatch, playMove, rematch, serializeForPlayer, setReady, submitBid } from '../engine/matchEngine';
import { RoomStore } from '../rooms/roomStore';
import { ClientToServerEvents, ServerToClientEvents } from '../../lib/socket/contracts';
import { GAME_CONFIG } from '../../lib/utils/config';
import { TimerManager } from '../timers/timerManager';
import { getLegalMoves } from '../../lib/domino/rules';


function debugLog(message: string, details?: Record<string, string | number | boolean>): void {
  const stamp = new Date().toISOString();
  const extra = details ? ` ${JSON.stringify(details)}` : '';
  // eslint-disable-next-line no-console
  console.log(`[prognoz][socket][${stamp}] ${message}${extra}`);
}

function toUserError(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return 'Не удалось обработать действие. Попробуйте ещё раз.';
}
export function registerIo(io: Server<ClientToServerEvents, ServerToClientEvents>): void {
  const store = new RoomStore();
  const timers = new TimerManager();

  const emitRoomState = (roomId: string) => {
    const room = store.get(roomId);
    if (!room) return;
    room.match.players.forEach((p) => {
      io.to(p.sessionId).emit('room:state', serializeForPlayer(room, p.id));
    });
  };

  const requestBidIfNeeded = (roomId: string) => {
    const room = store.get(roomId);
    if (!room || room.match.status !== 'round_bidding' || !room.match.round) return;
    const seat = room.match.round.bidTurnSeat;
    const player = room.match.players.find((p) => p.seatIndex === seat)!;
    const options = getBidOptions(room);
    io.to(player.sessionId).emit('bid:requested', { roomId, playerId: player.id, options, timeoutSeconds: GAME_CONFIG.bidTimeoutSeconds });
    timers.start(
      `bid:${roomId}`,
      GAME_CONFIG.bidTimeoutSeconds,
      (secondsLeft) => io.to(roomId).emit('timer:update', { roomId, type: 'bid', secondsLeft, playerId: player.id }),
      async () => {
        const fallback = options.includes(0) ? 0 : options[0];
        debugLog('bid:timeout:auto', { roomId, playerId: player.id, bid: fallback });
        const result = submitBid(room, player.id, fallback);
        await store.upsert(room);
        io.to(roomId).emit('bid:accepted', { roomId, playerId: player.id, bid: fallback });
        if (result.biddingComplete && room.match.round) {
          const starter = room.match.players.find((p) => p.seatIndex === room.match.round!.starterSeat)!;
          io.to(roomId).emit('phase:playing_started', { roomId, roundNumber: room.match.round.roundNumber, firstTurnPlayerId: starter.id });
        }
        emitRoomState(roomId);
        requestBidIfNeeded(roomId);
        requestMoveIfNeeded(roomId);
      }
    );
  };

  const requestMoveIfNeeded = (roomId: string) => {
    const room = store.get(roomId);
    if (!room || room.match.status !== 'round_playing' || !room.match.round) return;
    const seat = room.match.round.trick.currentTurnSeat;
    const player = room.match.players.find((p) => p.seatIndex === seat)!;
    const legal = getLegalMoves(player.hand, room.match.round.trick.plays);
    io.to(player.sessionId).emit('move:requested', {
      roomId,
      playerId: player.id,
      legalDominoIds: legal.map((d) => d.id),
      timeoutSeconds: GAME_CONFIG.playTimeoutSeconds
    });
    timers.start(
      `play:${roomId}`,
      GAME_CONFIG.playTimeoutSeconds,
      (secondsLeft) => io.to(roomId).emit('timer:update', { roomId, type: 'play', secondsLeft, playerId: player.id }),
      async () => {
        const random = legal[Math.floor(Math.random() * legal.length)];
        debugLog('play:timeout:auto', { roomId, playerId: player.id, dominoId: random.id });
        const outcome = playMove(room, player.id, random.id);
        await store.upsert(room);
        io.to(roomId).emit('move:accepted', { roomId, playerId: player.id, dominoId: random.id });
        if (outcome.trickResolved) {
          io.to(roomId).emit('trick:resolved', { roomId, winnerId: outcome.trickResolved.winnerId, trickIndex: outcome.trickResolved.trickIndex });
        }
        if (outcome.roundScored) {
          io.to(roomId).emit('round:scored', { roomId, summary: outcome.roundScored.summary });
        }
        if (outcome.nextRoundStarted) {
          io.to(roomId).emit('round:started', { roomId, roundNumber: outcome.nextRoundStarted.roundNumber, starterPlayerId: outcome.nextRoundStarted.starterPlayerId });
        }
        if (outcome.matchFinished) {
          io.to(roomId).emit('match:finished', { roomId, winners: outcome.matchFinished.winners });
        }
        emitRoomState(roomId);
        requestMoveIfNeeded(roomId);
        requestBidIfNeeded(roomId);
      }
    );
  };

  io.on('connection', (socket) => {
    socket.on('room:create', async ({ playerName, sessionId }) => {
      try {
        socket.data.sessionId = sessionId;
        socket.join(sessionId);
        const room = createRoom(playerName, sessionId);
        debugLog('room:create', { roomId: room.roomId, playerName });
        await store.upsert(room);
        socket.join(room.roomId);
        emitRoomState(room.roomId);
      } catch (error) {
        socket.emit('room:error', { message: toUserError(error) });
      }
    });

    socket.on('room:join', async ({ roomCodeOrId, playerName, sessionId }) => {
      try {
        socket.data.sessionId = sessionId;
        socket.join(sessionId);
        const room = store.get(roomCodeOrId) ?? store.listByCode(roomCodeOrId);
        if (!room) throw new Error('Комната не найдена');
        joinRoom(room, playerName, sessionId);
        debugLog('room:join', { roomId: room.roomId, playerName });
        await store.upsert(room);
        socket.join(room.roomId);
        io.to(room.roomId).emit('lobby:updated', { roomId: room.roomId });
        emitRoomState(room.roomId);
      } catch (error) {
        socket.emit('room:error', { message: toUserError(error) });
      }
    });

    socket.on('player:ready', async ({ roomId, playerId, ready }) => {
      const room = store.get(roomId);
      if (!room) return;
      try {
        setReady(room, playerId, ready);
        const start = maybeStartMatch(room);
        await store.upsert(room);
        if (start.started) {
          debugLog('match:started', { roomId, roundNumber: start.roundNumber });
          io.to(roomId).emit('starter:draw', { roomId, starterPlayerId: start.starterPlayerId });
          io.to(roomId).emit('match:started', { roomId });
          io.to(roomId).emit('round:started', { roomId, roundNumber: start.roundNumber, starterPlayerId: start.roundStarterPlayerId });
        }
        emitRoomState(roomId);
        requestBidIfNeeded(roomId);
      } catch (error) {
        socket.emit('room:error', { message: toUserError(error) });
      }
    });

    socket.on('bid:submit', async ({ roomId, playerId, bid }) => {
      const room = store.get(roomId);
      if (!room) return;
      try {
        timers.clear(`bid:${roomId}`);
        const result = submitBid(room, playerId, bid);
        debugLog('bid:submit', { roomId, playerId, bid });
        await store.upsert(room);
        io.to(roomId).emit('bid:accepted', { roomId, playerId, bid });
        if (result.biddingComplete && room.match.round) {
          const starter = room.match.players.find((p) => p.seatIndex === room.match.round!.starterSeat)!;
          io.to(roomId).emit('phase:playing_started', { roomId, roundNumber: room.match.round.roundNumber, firstTurnPlayerId: starter.id });
        }
        emitRoomState(roomId);
        requestBidIfNeeded(roomId);
        requestMoveIfNeeded(roomId);
      } catch (error) {
        socket.emit('room:error', { message: toUserError(error) });
      }
    });

    socket.on('move:play', async ({ roomId, playerId, dominoId }) => {
      const room = store.get(roomId);
      if (!room) return;
      try {
        timers.clear(`play:${roomId}`);
        const outcome = playMove(room, playerId, dominoId);
        debugLog('move:play', { roomId, playerId, dominoId });
        await store.upsert(room);
        io.to(roomId).emit('move:accepted', { roomId, playerId, dominoId });
        if (outcome.trickResolved) {
          io.to(roomId).emit('trick:resolved', { roomId, winnerId: outcome.trickResolved.winnerId, trickIndex: outcome.trickResolved.trickIndex });
        }
        if (outcome.roundScored) {
          io.to(roomId).emit('round:scored', { roomId, summary: outcome.roundScored.summary });
        }
        if (outcome.nextRoundStarted) {
          io.to(roomId).emit('round:started', { roomId, roundNumber: outcome.nextRoundStarted.roundNumber, starterPlayerId: outcome.nextRoundStarted.starterPlayerId });
        }
        if (outcome.matchFinished) {
          io.to(roomId).emit('match:finished', { roomId, winners: outcome.matchFinished.winners });
        }
        emitRoomState(roomId);
        requestMoveIfNeeded(roomId);
        requestBidIfNeeded(roomId);
      } catch (error) {
        socket.emit('room:error', { message: toUserError(error) });
      }
    });

    socket.on('match:rematch', async ({ roomId, playerId }) => {
      const room = store.get(roomId);
      if (!room) return;
      try {
        const info = rematch(room, playerId);
        debugLog('match:rematch', { roomId, playerId });
        await store.upsert(room);
        io.to(roomId).emit('match:started', { roomId });
        io.to(roomId).emit('round:started', { roomId, roundNumber: info.roundNumber, starterPlayerId: info.starterPlayerId });
        emitRoomState(roomId);
        requestBidIfNeeded(roomId);
      } catch (error) {
        socket.emit('room:error', { message: toUserError(error) });
      }
    });

    socket.on('player:reconnect', async ({ roomId, sessionId }) => {
      const room = await store.hydrate(roomId);
      if (!room) return;
      const player = room.match.players.find((p) => p.sessionId === sessionId);
      if (!player) return;
      socket.data.sessionId = sessionId;
      player.connected = true;
      player.autoPlay = false;
      debugLog('player:reconnect', { roomId, playerId: player.id });
      await store.upsert(room);
      socket.join(sessionId);
      socket.join(roomId);
      io.to(roomId).emit('player:reconnected', { roomId, playerId: player.id });
      emitRoomState(roomId);
    });

    socket.on('disconnect', () => {
      const sessionId = socket.data.sessionId as string | undefined;
      if (!sessionId) return;
      for (const room of store.all()) {
        const target = room.match.players.find((p) => p.sessionId === sessionId);
        if (!target) continue;
        target.connected = false;
        debugLog('player:disconnected', { roomId: room.roomId, playerId: target.id });
        io.to(room.roomId).emit('player:disconnected', { roomId: room.roomId, playerId: target.id });
        timers.start(
          `disc:${room.roomId}:${target.id}`,
          GAME_CONFIG.disconnectGraceSeconds,
          (secondsLeft) => io.to(room.roomId).emit('timer:update', { roomId: room.roomId, type: 'disconnect', secondsLeft, playerId: target.id }),
          async () => {
            if (!target.connected) {
              target.autoPlay = true;
              debugLog('disconnect:autoPlay:enabled', { roomId: room.roomId, playerId: target.id });
              await store.upsert(room);
              emitRoomState(room.roomId);
            }
          }
        );
      }
    });
  });
}
