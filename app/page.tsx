'use client';

import { useRouter } from 'next/navigation';
import { LandingForm } from '../components/lobby/LandingForm';
import { getSocket } from '../lib/socket/client';
import { ClientRoomState } from '../types/client';

function getSessionId(): string {
  if (typeof window === 'undefined') return '';
  const existing = localStorage.getItem('prognoz_session');
  if (existing) return existing;
  const next = Math.random().toString(36).slice(2, 12);
  localStorage.setItem('prognoz_session', next);
  return next;
}

export default function HomePage() {
  const router = useRouter();

  const create = (name: string) => {
    const sessionId = getSessionId();
    const socket = getSocket();
    socket.emit('room:create', { playerName: name.trim(), sessionId });
    socket.once('room:state', (state: ClientRoomState) => {
      localStorage.setItem('prognoz_player', state.match.players.find((p) => p.sessionId === sessionId)?.id ?? '');
      router.push(`/room/${state.roomId}`);
    });
  };

  const join = (name: string, code: string) => {
    const sessionId = getSessionId();
    const socket = getSocket();
    socket.emit('room:join', { roomCodeOrId: code.trim().toUpperCase(), playerName: name.trim(), sessionId });
    socket.once('room:state', (state: ClientRoomState) => {
      localStorage.setItem('prognoz_player', state.match.players.find((p) => p.sessionId === sessionId)?.id ?? '');
      router.push(`/room/${state.roomId}`);
    });
  };

  return <LandingForm onCreate={create} onJoin={join} />;
}
