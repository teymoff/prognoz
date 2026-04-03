import { describe, expect, it } from 'vitest';
import { createRoom, joinRoom, maybeStartMatch, playMove, submitBid } from '../server/engine/matchEngine';
import { getNextRoundStarter } from '../lib/utils/seat';

function setupRoom() {
  const room = createRoom('A', 's1');
  joinRoom(room, 'B', 's2');
  joinRoom(room, 'C', 's3');
  room.match.players.forEach((p) => {
    p.ready = true;
  });
  const start = maybeStartMatch(room);
  expect(start.started).toBe(true);
  return room;
}

function playCurrentRound(room: ReturnType<typeof setupRoom>) {
  const round = room.match.round!;
  for (const seat of round.bidOrder) {
    const p = room.match.players.find((x) => x.seatIndex === seat)!;
    submitBid(room, p.id, 0);
  }
  for (let t = 0; t < round.roundNumber; t += 1) {
    const leader = room.match.round!.trick.currentTurnSeat;
    const seatOrder = Array.from({ length: room.match.players.length }, (_, i) =>
      (leader + i) % room.match.players.length
    );
    for (const seat of seatOrder) {
      const p = room.match.players.find((x) => x.seatIndex === seat)!;
      playMove(room, p.id, p.hand[0].id);
    }
  }
}

describe('engine state-transition hardening', () => {
  it('trick winner becomes next trick leader in actual state', () => {
    const room = setupRoom();
    playCurrentRound(room); // finish round 1 -> round 2

    const round = room.match.round!;
    expect(round.roundNumber).toBeGreaterThan(1);

    for (const seat of round.bidOrder) {
      const p = room.match.players.find((x) => x.seatIndex === seat)!;
      submitBid(room, p.id, 0);
    }

    const leader = room.match.round!.trick.currentTurnSeat;
    const seatOrder = Array.from({ length: room.match.players.length }, (_, i) => (leader + i) % room.match.players.length);

    for (const seat of seatOrder) {
      const p = room.match.players.find((x) => x.seatIndex === seat)!;
      playMove(room, p.id, p.hand[0].id);
    }

    const winnerSeat = room.match.round!.trickHistory[0].winnerSeat!;
    expect(room.match.round!.trick.leaderSeat).toBe(winnerSeat);
    expect(room.match.round!.trick.currentTurnSeat).toBe(winnerSeat);
  });

  it('next round starter rotates correctly in actual match state', () => {
    const room = setupRoom();
    const starterBefore = room.match.starterSeat;
    playCurrentRound(room);

    expect(room.match.roundIndex).toBe(1);
    expect(room.match.starterSeat).toBe(getNextRoundStarter(starterBefore, room.match.players.length));
  });
});
