import { Player } from '../../types/game';

export function LobbyView({ roomCode, players, meId, onReady }: { roomCode: string; players: Player[]; meId: string; onReady: () => void }) {
  const me = players.find((p) => p.id === meId);
  return (
    <div className="panel max-w-2xl mx-auto mt-6 space-y-3">
      <h2 className="text-2xl font-semibold">Лобби</h2>
      <p>
        Код комнаты: <span className="font-mono font-bold">{roomCode}</span>
      </p>
      <ul className="space-y-2">
        {players.map((p) => (
          <li key={p.id} className="flex justify-between rounded bg-white/10 px-3 py-2">
            <span>{p.name}</span>
            <span>{p.ready ? 'Готов' : 'Не готов'}</span>
          </li>
        ))}
      </ul>
      <button className="rounded bg-amber-500 px-4 py-2" onClick={onReady}>
        {me?.ready ? 'Отменить готовность' : 'Готов'}
      </button>
      <p className="text-white/70">Игра стартует автоматически, когда готовы 3–4 игрока.</p>
    </div>
  );
}
