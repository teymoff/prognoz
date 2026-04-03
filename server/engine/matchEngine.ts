import {
  createDominoSet,
  getAllowedBids,
  getLegalMoves,
  resolveTrickWinner,
  scoreRound,
  shuffleDominoes,
  validateBid,
  compareDominoes
} from '../../lib/domino/rules';
import { buildRoundSequence } from '../../lib/utils/round';
import { getNextRoundStarter, getNextSeat } from '../../lib/utils/seat';
import { Bid, Domino, MatchState, Player, Room, RoundState, TrickPlay } from '../../types/game';
import { ClientRoomState, RoundSummaryView } from '../../types/client';

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function createCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function appendLog(state: MatchState, text: string): void {
  state.log = [...state.log.slice(-59), text];
}

export function createRoom(playerName: string, sessionId: string): Room {
  const player: Player = {
    id: makeId('p'),
    sessionId,
    name: playerName,
    seatIndex: 0,
    ready: false,
    connected: true,
    autoPlay: false,
    hand: [],
    totalScore: 0
  };

  return {
    roomId: makeId('r'),
    code: createCode(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    match: {
      status: 'lobby',
      playerCount: 3,
      roundSequence: [],
      roundIndex: 0,
      starterSeat: 0,
      players: [player],
      log: ['Комната создана'],
      updatedAt: Date.now()
    }
  };
}

export function joinRoom(room: Room, playerName: string, sessionId: string): Player {
  const existing = room.match.players.find((p) => p.sessionId === sessionId);
  if (existing) {
    existing.connected = true;
    return existing;
  }
  if (room.match.status !== 'lobby') throw new Error('Матч уже начался');
  if (room.match.players.length >= 4) throw new Error('Комната заполнена');

  const player: Player = {
    id: makeId('p'),
    sessionId,
    name: playerName,
    seatIndex: room.match.players.length,
    ready: false,
    connected: true,
    autoPlay: false,
    hand: [],
    totalScore: 0
  };
  room.match.players.push(player);
  appendLog(room.match, `${player.name} присоединился`);
  return player;
}

export function setReady(room: Room, playerId: string, ready: boolean): void {
  const player = room.match.players.find((p) => p.id === playerId);
  if (!player) throw new Error('Игрок не найден');
  if (room.match.status !== 'lobby') return;
  player.ready = ready;
}

function dealRound(match: MatchState): RoundState {
  const roundNumber = match.roundSequence[match.roundIndex];
  const deck = shuffleDominoes(createDominoSet());
  const roundHands = new Map<string, Domino[]>();
  match.players.forEach((p) => roundHands.set(p.id, []));

  for (let i = 0; i < roundNumber; i += 1) {
    for (let seatOffset = 0; seatOffset < match.players.length; seatOffset += 1) {
      const seat = (match.starterSeat + seatOffset) % match.players.length;
      const player = match.players.find((p) => p.seatIndex === seat)!;
      roundHands.get(player.id)!.push(deck.shift()!);
    }
  }

  match.players.forEach((p) => {
    p.hand = roundHands.get(p.id)!;
  });

  const tricksWon = Object.fromEntries(match.players.map((p) => [p.id, 0])) as Record<string, number>;
  const bidOrder = Array.from({ length: match.players.length }, (_, i) => (match.starterSeat + i) % match.players.length);

  return {
    roundIndex: match.roundIndex,
    roundNumber,
    starterSeat: match.starterSeat,
    phase: 'bidding',
    bids: {},
    tricksWon,
    bidOrder,
    bidTurnSeat: match.starterSeat,
    trick: {
      index: 0,
      leaderSeat: match.starterSeat,
      currentTurnSeat: match.starterSeat,
      plays: []
    },
    trickHistory: [],
    scoreDelta: {},
    deckRemainder: deck
  };
}

function runStarterDraw(match: MatchState): number {
  let contenders = [...match.players];
  while (contenders.length > 1) {
    const shuffled = shuffleDominoes(createDominoSet());
    const draws = contenders.map((p, idx) => ({ player: p, domino: shuffled[idx] }));
    let best = draws[0];
    for (let i = 1; i < draws.length; i += 1) {
      if (compareDominoes(draws[i].domino, best.domino, 0, 0) > 0) best = draws[i];
    }
    const tied = draws.filter((d) => compareDominoes(d.domino, best.domino, 0, 0) === 0).map((d) => d.player);
    contenders = tied;
  }
  return contenders[0].seatIndex;
}

function seatPlayer(match: MatchState, seat: number): Player {
  return match.players.find((p) => p.seatIndex === seat)!;
}

export function maybeStartMatch(room: Room):
  | { started: false }
  | { started: true; starterPlayerId: string; roundNumber: number; roundStarterPlayerId: string } {
  const match = room.match;
  const count = match.players.length;
  if (match.status !== 'lobby') return { started: false };
  if (!(count === 3 || count === 4)) return { started: false };
  if (!match.players.every((p) => p.ready)) return { started: false };

  const seats = shuffleDominoes(match.players.map((p, i) => ({ id: String(i), a: i, b: 0 }))).map((d) => d.a);

  match.players.forEach((p, idx) => {
    p.seatIndex = seats[idx];
  });
  match.playerCount = count as 3 | 4;
  match.roundSequence = buildRoundSequence(match.playerCount);
  match.status = 'starter_draw';

  const starter = runStarterDraw(match);
  match.starterSeat = starter;
  const starterPlayerId = seatPlayer(match, starter).id;
  match.status = 'round_dealing';
  match.roundIndex = 0;
  match.round = dealRound(match);
  match.status = 'round_bidding';
  appendLog(match, `Матч начался. Стартовый игрок: ${seatPlayer(match, starter).name}`);

  return {
    started: true,
    starterPlayerId,
    roundNumber: match.round.roundNumber,
    roundStarterPlayerId: seatPlayer(match, match.round.starterSeat).id
  };
}

export function submitBid(room: Room, playerId: string, bid: Bid): { biddingComplete: boolean } {
  const match = room.match;
  if (match.status !== 'round_bidding' || !match.round) throw new Error('Сейчас не этап ставок');
  const round = match.round;
  const current = seatPlayer(match, round.bidTurnSeat);
  if (current.id !== playerId) throw new Error('Сейчас ход другого игрока');
  if (round.bids[playerId] !== undefined) throw new Error('Ставка уже сделана');

  const orderedExisting = round.bidOrder
    .map((seat) => seatPlayer(match, seat).id)
    .filter((id) => round.bids[id] !== undefined)
    .map((id) => round.bids[id]);

  const validation = validateBid(round.roundNumber, orderedExisting as Bid[], bid, match.playerCount);
  if (!validation.ok) throw new Error(validation.reason);

  round.bids[playerId] = bid;
  appendLog(match, `${current.name}: ставка ${bid === 0 ? 'пас' : bid}`);

  const bidCount = Object.keys(round.bids).length;
  if (bidCount === match.players.length) {
    round.phase = 'playing';
    match.status = 'round_playing';
    round.trick.currentTurnSeat = round.starterSeat;
    return { biddingComplete: true };
  }

  round.bidTurnSeat = getNextSeat(round.bidTurnSeat, match.players.length);
  return { biddingComplete: false };
}

export function getBidOptions(room: Room): Bid[] {
  const match = room.match;
  if (!match.round) return [];
  const round = match.round;
  const currentSeat = round.bidTurnSeat;
  const playerIdsInOrder = round.bidOrder.map((seat) => seatPlayer(match, seat).id);
  const existing = playerIdsInOrder.filter((id) => round.bids[id] !== undefined).map((id) => round.bids[id]);
  if (seatPlayer(match, currentSeat).id in round.bids) return [];
  return getAllowedBids(round.roundNumber, existing as Bid[], match.players.length);
}

export interface MoveResolution {
  trickResolved?: { winnerId: string; trickIndex: number };
  roundScored?: { summary: RoundSummaryView };
  nextRoundStarted?: { roundNumber: number; starterPlayerId: string };
  matchFinished?: { winners: string[] };
}

export function playMove(room: Room, playerId: string, dominoId: string): MoveResolution {
  const match = room.match;
  if (match.status !== 'round_playing' || !match.round) throw new Error('Сейчас нельзя ходить');
  const round = match.round;
  const current = seatPlayer(match, round.trick.currentTurnSeat);
  if (current.id !== playerId) throw new Error('Сейчас ход другого игрока');

  const domino = current.hand.find((d) => d.id === dominoId);
  if (!domino) throw new Error('Кость не найдена в руке');
  const legal = getLegalMoves(current.hand, round.trick.plays);
  if (!legal.some((d) => d.id === dominoId)) throw new Error('Недопустимый ход');

  current.hand = current.hand.filter((d) => d.id !== dominoId);
  const play: TrickPlay = {
    playerId,
    domino,
    order: round.trick.plays.length,
    seatIndex: current.seatIndex
  };
  round.trick.plays.push(play);
  appendLog(match, `${current.name} сыграл ${domino.a}/${domino.b}`);

  if (round.trick.plays.length < match.players.length) {
    round.trick.currentTurnSeat = getNextSeat(round.trick.currentTurnSeat, match.players.length);
    return {};
  }

  const winnerPlay = resolveTrickWinner(round.trick.plays);
  const winner = match.players.find((p) => p.id === winnerPlay.playerId)!;
  round.trick.winnerSeat = winner.seatIndex;
  const resolvedTrickIndex = round.trick.index;
  round.trickHistory.push({ ...round.trick, plays: [...round.trick.plays] });
  round.tricksWon[winner.id] += 1;
  appendLog(match, `Взятку взял ${winner.name}`);

  const result: MoveResolution = {
    trickResolved: { winnerId: winner.id, trickIndex: resolvedTrickIndex }
  };

  if (round.trickHistory.length === round.roundNumber) {
    round.phase = 'scoring';
    match.status = 'round_scoring';
    for (const p of match.players) {
      const delta = scoreRound(round.roundNumber, round.bids[p.id], round.tricksWon[p.id]);
      round.scoreDelta[p.id] = delta;
      p.totalScore += delta;
    }

    result.roundScored = {
      summary: {
        roundNumber: round.roundNumber,
        bids: { ...round.bids },
        tricksWon: { ...round.tricksWon },
        scoreDelta: { ...round.scoreDelta }
      }
    };

    if (match.roundIndex === match.roundSequence.length - 1) {
      match.status = 'finished';
      const max = Math.max(...match.players.map((p) => p.totalScore));
      match.winners = match.players.filter((p) => p.totalScore === max).map((p) => p.id);
      appendLog(match, 'Матч завершен');
      result.matchFinished = { winners: [...match.winners] };
      return result;
    }

    match.roundIndex += 1;
    match.starterSeat = getNextRoundStarter(match.starterSeat, match.players.length);
    match.status = 'round_dealing';
    match.round = dealRound(match);
    match.status = 'round_bidding';
    result.nextRoundStarted = {
      roundNumber: match.round.roundNumber,
      starterPlayerId: seatPlayer(match, match.round.starterSeat).id
    };
    return result;
  }

  round.trick = {
    index: round.trick.index + 1,
    leaderSeat: winner.seatIndex,
    currentTurnSeat: winner.seatIndex,
    plays: []
  };

  return result;
}

export function rematch(room: Room, initiatorPlayerId: string): { roundNumber: number; starterPlayerId: string } {
  const match = room.match;
  if (match.status !== 'finished') {
    throw new Error('Реванш доступен только после завершения матча');
  }
  if (!match.players.some((p) => p.id === initiatorPlayerId)) {
    throw new Error('Игрок не найден');
  }

  match.players.forEach((p) => {
    p.ready = true;
    p.hand = [];
    p.totalScore = 0;
  });

  match.roundIndex = 0;
  match.status = 'lobby';
  match.roundSequence = buildRoundSequence(match.playerCount);
  match.log = ['Реванш начат'];
  match.winners = undefined;

  const started = maybeStartMatch(room);
  if (!started.started) {
    throw new Error('Не удалось начать реванш');
  }

  return {
    roundNumber: started.roundNumber,
    starterPlayerId: started.roundStarterPlayerId
  };
}

export function serializeForPlayer(room: Room, playerId: string): ClientRoomState {
  return {
    roomId: room.roomId,
    code: room.code,
    match: {
      ...room.match,
      players: room.match.players.map((p) => ({
        ...p,
        hand: p.id === playerId ? p.hand : Array.from({ length: p.hand.length }, (_, i) => ({ id: `hidden-${i}`, a: -1, b: -1 }))
      }))
    }
  };
}
