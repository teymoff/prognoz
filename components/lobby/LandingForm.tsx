'use client';

import { FormEvent, useState } from 'react';

interface Props {
  onCreate: (name: string) => void;
  onJoin: (name: string, code: string) => void;
}

export function LandingForm({ onCreate, onJoin }: Props) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');

  const canSubmit = name.trim().length >= 2;

  return (
    <div className="panel max-w-xl mx-auto mt-10 space-y-4">
      <h1 className="text-3xl font-bold">Прогноз</h1>
      <p className="text-white/80">Приватная комната для игры в домино на взятки (3–4 игрока).</p>
      <input className="w-full rounded bg-white/10 p-2" placeholder="Ваше имя" value={name} onChange={(e) => setName(e.target.value)} />
      <div className="flex gap-2">
        <button disabled={!canSubmit} className="rounded bg-emerald-500 px-4 py-2 disabled:opacity-40" onClick={() => onCreate(name)}>
          Создать комнату
        </button>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          onJoin(name, code);
        }}
      >
        <input className="flex-1 rounded bg-white/10 p-2 uppercase" placeholder="Код комнаты" value={code} onChange={(e) => setCode(e.target.value)} />
        <button disabled={!canSubmit || !code} className="rounded bg-blue-500 px-4 py-2 disabled:opacity-40" type="submit">
          Войти
        </button>
      </form>
    </div>
  );
}
