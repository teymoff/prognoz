'use client';

import { useMemo, useState } from 'react';
import { DominoTile } from './DominoTile';
import { ClientRoomState, RoundSummaryView } from '../../types/client';
import { Bid } from '../../types/game';

interface GameTableProps {
  state: ClientRoomState;
  meId: string;
  onBid: (bid: Bid) => void;
  onPlay: (dominoId: string) => void;
  legalDominoIds: string[];
  bidOptions: Bid[];
  timer: number | null;
  roundSummary: RoundSummaryView | null;
  onCloseRoundSummary: () => void;
}

function scoreExplanation(bid: number, actual: number, delta: number): string {
  if (bid === 0) {
    return `Сказал пас, взял ${actual} → ${delta >= 0 ? '+' : ''}${delta}`;
  }
  if (bid === actual) {
    return `Сказал ${bid}, взял ${actual} → +${delta}`;
  }
  return `Сказал ${bid}, взял ${actual} → разница ${Math.abs(bid - actual)} → ${delta}`;
}

export function GameTable({ state, meId, onBid, onPlay, legalDominoIds, bidOptions, timer, roundSummary, onCloseRoundSummary }: GameTableProps) {
  const [showHelp, setShowHelp] = useState(false);
  const me = state.match.players.find((p) => p.id === meId);
  const round = state.match.round;
  const currentTurn = round ? state.match.players.find((p) => p.seatIndex === round.trick.currentTurnSeat) : null;
  const logs = state.match.log;

  const legalSet = useMemo(() => new Set<string>(legalDominoIds), [legalDominoIds]);
  const isMyBidTurn = round ? state.match.players.find((p) => p.seatIndex === round.bidTurnSeat)?.id === meId : false;
  const allRoundBids = round ? Array.from({ length: round.roundNumber + 1 }, (_, i) => i) : [];
  const blockedBids = allRoundBids.filter((candidate) => !bidOptions.includes(candidate));
  const blockedBidReason =
    state.match.status === 'round_bidding' && isMyBidTurn && blockedBids.length > 0
      ? blockedBids.length === 1
        ? `Ставка ${blockedBids[0] === 0 ? 'пас' : blockedBids[0]} недоступна: сумма ставок не должна равняться номеру раунда.`
        : 'Часть ставок недоступна: сумма ставок не должна равняться номеру раунда.'
      : '';
  const blockedMoveReason =
    state.match.status === 'round_playing' && currentTurn?.id === meId && me?.hand.some((d) => !legalSet.has(d.id))
      ? 'Недоступно: после дубля можно играть только дубль или 0/1, если они есть в руке.'
      : '';

  return (
    <div className="p-3 space-y-3">
      <div className="grid md:grid-cols-3 gap-3">
        <div className="panel">
          <div>Раунд: {round?.roundNumber ?? '-'}</div>
          <div>Взятка: {(round?.trick.index ?? 0) + 1}</div>
          <div className="text-yellow-300">Ход: {currentTurn?.name ?? '-'}</div>
          <div className="text-xl font-bold">Таймер: {timer ?? '-'}с</div>
        </div>
        <div className="panel md:col-span-2 overflow-auto">
          <h3 className="font-semibold">Игроки</h3>
          <div className="grid sm:grid-cols-2 gap-2 mt-2">
            {state.match.players.map((p) => (
              <div key={p.id} className={`rounded p-2 ${currentTurn?.id === p.id ? 'bg-yellow-500/20' : 'bg-white/5'}`}>
                <div>{p.name}</div>
                <div>Ставка: {round?.bids?.[p.id] === 0 ? 'пас' : round?.bids?.[p.id] ?? '-'}</div>
                <div>Взяток: {round?.tricksWon?.[p.id] ?? 0}</div>
                <div>Счёт: {p.totalScore}</div>
                <div>Костей в руке: {p.hand.length}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {state.match.status === 'round_bidding' && (
        <div className="panel flex flex-wrap gap-2 items-center">
          <span>Ваша ставка:</span>
          {bidOptions.map((b) => (
            <button key={b} className="rounded bg-blue-500 px-3 py-1" onClick={() => onBid(b)}>
              {b === 0 ? 'пас' : b}
            </button>
          ))}
          {blockedBidReason && <div className="w-full text-sm text-amber-200 mt-1">{blockedBidReason}</div>}
        </div>
      )}

      <div className="panel">
        <h3 className="font-semibold">Текущая взятка</h3>
        <div className="flex flex-wrap gap-2 mt-2">
          {round?.trick.plays.map((play) => (
            <div key={play.playerId + play.order} className="text-center">
              <DominoTile domino={play.domino} />
              <div className="text-xs">{state.match.players.find((p) => p.id === play.playerId)?.name}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="panel">
        <h3 className="font-semibold">Ваша рука</h3>
        <div className="flex flex-wrap gap-2 mt-2">
          {me?.hand.map((domino) => {
            const legal = legalSet.has(domino.id);
            return <DominoTile key={domino.id} domino={domino} highlight={legal} disabled={!legal || state.match.status !== 'round_playing'} onClick={() => onPlay(domino.id)} />;
          })}
        </div>
        {blockedMoveReason && <div className="text-sm text-amber-200 mt-2">{blockedMoveReason}</div>}
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        <div className="panel max-h-40 overflow-auto">
          <h3 className="font-semibold">Лог действий</h3>
          <ul className="text-sm list-disc pl-5">
            {logs.slice().reverse().map((line, idx) => (
              <li key={`${line}-${idx}`}>{line}</li>
            ))}
          </ul>
        </div>
        <div className="panel max-h-40 overflow-auto">
          <h3 className="font-semibold">История взяток</h3>
          <ul className="text-sm space-y-1">
            {round?.trickHistory.map((t) => (
              <li key={t.index}>Взятка {t.index + 1}: победил {state.match.players.find((p) => p.seatIndex === t.winnerSeat)?.name}</li>
            ))}
          </ul>
        </div>
      </div>

      {roundSummary && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="panel max-w-2xl w-full space-y-3">
            <h3 className="text-xl font-semibold">Итоги раунда {roundSummary.roundNumber}</h3>
            <div className="space-y-2 max-h-72 overflow-auto">
              {state.match.players.map((p) => {
                const bid = roundSummary.bids[p.id] ?? 0;
                const actual = roundSummary.tricksWon[p.id] ?? 0;
                const delta = roundSummary.scoreDelta[p.id] ?? 0;
                return (
                  <div key={p.id} className="rounded bg-white/10 p-2 text-sm">
                    <div className="font-medium">{p.name}</div>
                    <div>Ставка: {bid === 0 ? 'пас' : bid}</div>
                    <div>Взял: {actual}</div>
                    <div>Изменение счёта: {delta >= 0 ? '+' : ''}{delta}</div>
                    <div>Итоговый счёт после раунда: {p.totalScore}</div>
                    <div className="text-white/80">{scoreExplanation(bid, actual, delta)}</div>
                  </div>
                );
              })}
            </div>
            <button className="rounded bg-white/20 px-3 py-1" onClick={onCloseRoundSummary}>Закрыть</button>
          </div>
        </div>
      )}

      <button className="fixed right-4 bottom-4 rounded-full bg-white/20 px-4 py-2" onClick={() => setShowHelp((v) => !v)}>
        ?
      </button>
      {showHelp && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4">
          <div className="panel max-w-md space-y-2">
            <h4 className="font-semibold">Подсказка по силе костей</h4>
            <p>0/1 — самая сильная кость.</p>
            <p>Дубли по убыванию: 6/6 ... 0/0.</p>
            <p>Не-дубли сравниваются по сумме очков.</p>
            <p>При равной сумме не-дублей сильнее та, что сыграна раньше.</p>
            <button className="rounded bg-white/20 px-3 py-1" onClick={() => setShowHelp(false)}>
              Закрыть
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
