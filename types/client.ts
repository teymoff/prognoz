import { Bid, MatchStatus, RoundPhase } from './game';

export interface DominoView {
  id: string;
  a: number;
  b: number;
}

export interface TrickPlayView {
  playerId: string;
  domino: DominoView;
  order: number;
  seatIndex: number;
}

export interface TrickView {
  index: number;
  leaderSeat: number;
  currentTurnSeat: number;
  plays: TrickPlayView[];
  winnerSeat?: number;
}

export interface PlayerView {
  id: string;
  sessionId: string;
  name: string;
  seatIndex: number;
  ready: boolean;
  connected: boolean;
  autoPlay: boolean;
  hand: DominoView[];
  totalScore: number;
}

export interface RoundSummaryView {
  roundNumber: number;
  bids: Record<string, Bid>;
  tricksWon: Record<string, number>;
  scoreDelta: Record<string, number>;
}

export interface RoundView {
  roundIndex: number;
  roundNumber: number;
  starterSeat: number;
  phase: RoundPhase;
  bids: Record<string, Bid>;
  tricksWon: Record<string, number>;
  bidOrder: number[];
  bidTurnSeat: number;
  trick: TrickView;
  trickHistory: TrickView[];
  scoreDelta: Record<string, number>;
  lastSummary?: RoundSummaryView;
}

export interface ClientMatchState {
  status: MatchStatus;
  playerCount: 3 | 4;
  roundSequence: number[];
  roundIndex: number;
  starterSeat: number;
  players: PlayerView[];
  round?: RoundView;
  winners?: string[];
  log: string[];
  updatedAt: number;
}

export interface ClientRoomState {
  roomId: string;
  code: string;
  match: ClientMatchState;
}
