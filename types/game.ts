export type MatchStatus =
  | 'lobby'
  | 'starter_draw'
  | 'round_dealing'
  | 'round_bidding'
  | 'round_playing'
  | 'round_scoring'
  | 'finished';

export type RoundPhase = 'dealing' | 'bidding' | 'playing' | 'scoring';

export type Bid = 0 | number;

export interface Domino {
  id: string;
  a: number;
  b: number;
}

export interface TrickPlay {
  playerId: string;
  domino: Domino;
  order: number;
  seatIndex: number;
}

export interface TrickState {
  index: number;
  leaderSeat: number;
  currentTurnSeat: number;
  plays: TrickPlay[];
  winnerSeat?: number;
}

export interface Player {
  id: string;
  sessionId: string;
  name: string;
  seatIndex: number;
  ready: boolean;
  connected: boolean;
  autoPlay: boolean;
  hand: Domino[];
  totalScore: number;
}

export interface RoundState {
  roundIndex: number;
  roundNumber: number;
  starterSeat: number;
  phase: RoundPhase;
  bids: Record<string, Bid>;
  tricksWon: Record<string, number>;
  bidOrder: number[];
  bidTurnSeat: number;
  trick: TrickState;
  trickHistory: TrickState[];
  scoreDelta: Record<string, number>;
  deckRemainder: Domino[];
}

export interface MatchState {
  status: MatchStatus;
  playerCount: 3 | 4;
  roundSequence: number[];
  roundIndex: number;
  starterSeat: number;
  players: Player[];
  initialStarterDraw?: Record<string, Domino>;
  round?: RoundState;
  winners?: string[];
  log: string[];
  updatedAt: number;
}

export interface Room {
  roomId: string;
  code: string;
  createdAt: number;
  updatedAt: number;
  match: MatchState;
}

export type GameEvent =
  | { type: 'room_created'; roomId: string }
  | { type: 'player_joined'; playerId: string }
  | { type: 'player_ready'; playerId: string }
  | { type: 'bid_submitted'; playerId: string; bid: Bid }
  | { type: 'domino_played'; playerId: string; dominoId: string }
  | { type: 'trick_resolved'; winnerId: string }
  | { type: 'round_scored'; roundNumber: number }
  | { type: 'match_finished'; winners: string[] };
