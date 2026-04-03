import { Bid } from '../../types/game';
import { ClientRoomState, RoundSummaryView } from '../../types/client';

export interface ClientToServerEvents {
  'room:create': (payload: { playerName: string; sessionId: string }) => void;
  'room:join': (payload: { roomCodeOrId: string; playerName: string; sessionId: string }) => void;
  'player:ready': (payload: { roomId: string; playerId: string; ready: boolean }) => void;
  'bid:submit': (payload: { roomId: string; playerId: string; bid: Bid }) => void;
  'move:play': (payload: { roomId: string; playerId: string; dominoId: string }) => void;
  'match:rematch': (payload: { roomId: string; playerId: string }) => void;
  'player:reconnect': (payload: { roomId: string; sessionId: string }) => void;
}

export interface ServerToClientEvents {
  'room:state': (payload: ClientRoomState) => void;
  'room:error': (payload: { message: string }) => void;
  'lobby:updated': (payload: { roomId: string }) => void;
  'starter:draw': (payload: { roomId: string; starterPlayerId: string }) => void;
  'match:started': (payload: { roomId: string }) => void;
  // round:started = NEW round created, bidding phase begins
  'round:started': (payload: { roomId: string; roundNumber: number; starterPlayerId: string }) => void;
  // phase:playing_started = bidding complete, trick-playing phase begins
  'phase:playing_started': (payload: { roomId: string; roundNumber: number; firstTurnPlayerId: string }) => void;
  'bid:requested': (payload: { roomId: string; playerId: string; options: Bid[]; timeoutSeconds: number }) => void;
  'bid:accepted': (payload: { roomId: string; playerId: string; bid: Bid }) => void;
  'move:requested': (payload: { roomId: string; playerId: string; legalDominoIds: string[]; timeoutSeconds: number }) => void;
  'move:accepted': (payload: { roomId: string; playerId: string; dominoId: string }) => void;
  'trick:resolved': (payload: { roomId: string; winnerId: string; trickIndex: number }) => void;
  'round:scored': (payload: { roomId: string; summary: RoundSummaryView }) => void;
  'match:finished': (payload: { roomId: string; winners: string[] }) => void;
  'timer:update': (payload: { roomId: string; type: 'bid' | 'play' | 'disconnect'; secondsLeft: number; playerId: string }) => void;
  'player:disconnected': (payload: { roomId: string; playerId: string }) => void;
  'player:reconnected': (payload: { roomId: string; playerId: string }) => void;
}
