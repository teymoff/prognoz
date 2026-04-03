import { Domino } from '../../types/game';

export function DominoTile({ domino, disabled, onClick, highlight }: { domino: Domino; disabled?: boolean; onClick?: () => void; highlight?: boolean }) {
  const hidden = domino.a === -1;
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg border p-2 min-w-16 ${highlight ? 'border-yellow-300 bg-yellow-200/20' : 'border-white/40 bg-white/10'} disabled:opacity-40`}
    >
      {hidden ? '🂠' : `${domino.a}/${domino.b}`}
    </button>
  );
}
