'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { getSocket } from '../../../lib/socket/client';
import { LobbyView } from '../../../components/lobby/LobbyView';
import { GameTable } from '../../../components/game/GameTable';
import { Bid } from '../../../types/game';
import { ClientRoomState, RoundSummaryView } from '../../../types/client';

interface StarterDrawInfo {
  roomId: string;
  starterPlayerId: string;
}

export default function RoomPage() {
  const params = useParams<{ roomId: string }>();
  const roomId = params.roomId;
  const [state, setState] = useState<ClientRoomState | null>(null);
  const [timer, setTimer] = useState<number | null>(null);
  const [bidOptions, setBidOptions] = useState<Bid[]>([]);
  const [legalDominoIds, setLegalDominoIds] = useState<string[]>([]);
  const [roundSummary, setRoundSummary] = useState<RoundSummaryView | null>(null);
  const [starterDraw, setStarterDraw] = useState<StarterDrawInfo | null>(null);
  const [roomError, setRoomError] = useState<string>('');
  const meId = typeof window !== 'undefined' ? localStorage.getItem('prognoz_player') ?? '' : '';

  useEffect(() => {
    const socket = getSocket();
    const sessionId = localStorage.getItem('prognoz_session') ?? '';
    socket.emit('player:reconnect', { roomId, sessionId });

    socket.on('room:state', (next) => {
      if (next.roomId === roomId) setState(next);
    });

    socket.on('starter:draw', (payload) => {
      if (payload.roomId !== roomId) return;
      setStarterDraw(payload);
      setTimeout(() => setStarterDraw(null), 2200);
    });

    socket.on('round:scored', (payload) => {
      if (payload.roomId === roomId) setRoundSummary(payload.summary);
    });

    socket.on('bid:requested', (payload) => {
      if (payload.roomId === roomId && payload.playerId === meId) setBidOptions(payload.options);
      else if (payload.roomId === roomId) setBidOptions([]);
    });

    socket.on('move:requested', (payload) => {
      if (payload.roomId === roomId && payload.playerId === meId) setLegalDominoIds(payload.legalDominoIds);
      else if (payload.roomId === roomId) setLegalDominoIds([]);
    });

    socket.on('timer:update', (payload) => {
      if (payload.roomId === roomId) setTimer(payload.secondsLeft);
    });

    socket.on('room:error', (payload) => {
      setRoomError(`Ошибка сервера: ${payload.message}`);
      setTimeout(() => setRoomError(''), 2500);
    });

    return () => {
      socket.off('room:state');
      socket.off('starter:draw');
      socket.off('round:scored');
      socket.off('bid:requested');
      socket.off('move:requested');
      socket.off('timer:update');
      socket.off('room:error');
    };
  }, [roomId, meId]);

  const me = useMemo(() => state?.match.players.find((p) => p.id === meId), [state, meId]);

  if (!state) return <div className="p-6">Подключение...</div>;

  if (state.match.status === 'lobby') {
    return (
      <LobbyView
        roomCode={state.code}
        players={state.match.players}
        meId={meId}
        onReady={() => getSocket().emit('player:ready', { roomId, playerId: meId, ready: !me?.ready })}
      />
    );
  }

  if (state.match.status === 'finished') {
    const winners = state.match.players.filter((p) => state.match.winners?.includes(p.id));
    return (
      <div className="p-4 space-y-3">
        <div className="panel max-w-2xl mx-auto">
          <h2 className="text-2xl font-semibold">Матч завершён</h2>
          <p>Победитель(и): {winners.map((w) => w.name).join(', ')}</p>
          <ul className="mt-2 space-y-1">
            {state.match.players.map((p) => (
              <li key={p.id}>
                {p.name}: {p.totalScore}
              </li>
            ))}
          </ul>
          <button className="mt-3 rounded bg-white/20 px-4 py-2" onClick={() => getSocket().emit('match:rematch', { roomId, playerId: meId })}>
            Реванш
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {starterDraw && (
        <div className="mx-auto mt-3 max-w-3xl panel text-center border-yellow-300/40">
          Стартовая вытяжка завершена: первым ходит {state.match.players.find((p) => p.id === starterDraw.starterPlayerId)?.name}
        </div>
      )}
      {roomError && <div className="mx-auto mt-3 max-w-3xl panel border-red-400/40 text-red-200">{roomError}</div>}
      <GameTable
        state={state}
        meId={meId}
        onBid={(bid) => getSocket().emit('bid:submit', { roomId, playerId: meId, bid })}
        onPlay={(dominoId) => getSocket().emit('move:play', { roomId, playerId: meId, dominoId })}
        legalDominoIds={legalDominoIds}
        bidOptions={bidOptions}
        timer={timer}
        roundSummary={roundSummary}
        onCloseRoundSummary={() => setRoundSummary(null)}
      />
    </div>
  );
}
