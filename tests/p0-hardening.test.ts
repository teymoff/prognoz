import { describe, expect, it } from 'vitest';
import { createRoom, joinRoom, maybeStartMatch, playMove, rematch, submitBid } from '../server/engine/matchEngine';
import { Room } from '../types/game';

function setupStartedRoom(): Room {
  const room = createRoom('A', 's1');
  const p1 = room.match.players[0];
  joinRoom(room, 'B', 's2');
  joinRoom(room, 'C', 's3');

  p1.ready = true;
  room.match.players[1].ready = true;
  room.match.players[2].ready = true;

  const started = maybeStartMatch(room);
  expect(started.started).toBe(true);
  return room;
}

describe('P0 hardening behaviors', () => {
  it('returns lifecycle metadata when match starts', () => {
    const room = setupStartedRoom();
    const start = maybeStartMatch(room);
    expect(start.started).toBe(false);
  });

  it('returns trick/round/match lifecycle outcomes from playMove', () => {
    const room = setupStartedRoom();
    const round = room.match.round!;

    const orderedPlayers = round.bidOrder.map((seat) => room.match.players.find((p) => p.seatIndex === seat)!);
    for (const player of orderedPlayers) {
      submitBid(room, player.id, 0);
    }

    const firstTrickPlayers = Array.from({ length: room.match.players.length }, (_, i) =>
      room.match.players.find((p) => p.seatIndex === (round.starterSeat + i) % room.match.players.length)!
    );

    let lastOutcome: ReturnType<typeof playMove> = {};
    for (const player of firstTrickPlayers) {
      lastOutcome = playMove(room, player.id, player.hand[0].id);
    }

    expect(lastOutcome.trickResolved).toBeDefined();
  });

  it('single-click rematch resets and starts immediately', () => {
    const room = setupStartedRoom();
    room.match.status = 'finished';
    room.match.roundIndex = 2;
    room.match.roundSequence = [1, 2, 3];
    room.match.players.forEach((p, i) => {
      p.totalScore = 100 - i;
      p.hand = [{ id: `${i}-x`, a: 6, b: 6 }];
      p.ready = false;
    });
    room.match.log = ['old'];
    room.match.winners = [room.match.players[0].id];

    const result = rematch(room, room.match.players[0].id);

    expect(result.roundNumber).toBeGreaterThan(0);
    expect(room.match.status).toBe('round_bidding');
    expect(room.match.roundIndex).toBe(0);
    expect(room.match.players.every((p) => p.totalScore === 0)).toBe(true);
    expect(room.match.players.every((p) => p.ready)).toBe(true);
    expect(room.match.players.every((p) => p.hand.length > 0)).toBe(true);
    expect(room.match.winners).toBeUndefined();
    expect(room.match.log[0]).toContain('Реванш начат');
  });
});
