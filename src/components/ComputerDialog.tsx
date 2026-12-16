import { useEffect, useState } from 'react';
import { getPref, setPref } from '../store/persistence';
import { BOT_LEVELS } from '../engine/bot';
import { useGame } from '../store/gameStore';
import { useUi } from '../store/uiStore';
import { startClock } from '../store/clockStore';

type ColorChoice = 'w' | 'b' | 'aleatoria';

const TIMES = [0, 5, 10, 15];

function loadPrefs(): { color: ColorChoice; level: number; minutes?: number } {
  try {
    const p = JSON.parse(localStorage.getItem('tutor-computador') ?? '');
    if (p && ['w', 'b', 'aleatoria'].includes(p.color) && p.level >= 1 && p.level <= 8) return p;
  } catch {
    /* sem preferências salvas */
  }
  return { color: 'w', level: 2 };
}

export default function ComputerDialog() {
  const open = useUi((s) => s.computerDialogOpen);
  const setOpen = useUi((s) => s.setComputerDialogOpen);
  const setTab = useUi((s) => s.setTab);
  const start = useGame((s) => s.startComputerGame);
  const [prefs, setPrefs] = useState(loadPrefs);
  useEffect(() => {
    if (!open) return;
    getPref('computer')
      .then((p) => p && setPrefs(p))
      .catch(() => {});
  }, [open]);
  if (!open) return null;

  function begin() {
    try {
      localStorage.setItem('tutor-computador', JSON.stringify(prefs));
    } catch {
      /* sem storage */
    }
    setPref('computer', prefs).catch(() => {});
    const color = prefs.color === 'aleatoria' ? (Math.random() < 0.5 ? 'w' : 'b') : prefs.color;
    start(color, prefs.level);
    startClock(useGame.getState().gameId, prefs.minutes ?? 0);
    setTab('analise');
    setOpen(false);
  }

  const chip = (active: boolean) =>
    `rounded-lg border-2 px-3 py-2 text-sm font-medium ${
      active ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50' : 'border-stone-200 dark:border-stone-700'
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={() => setOpen(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pc-titulo"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl dark:bg-stone-800"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="pc-titulo" className="mb-3 text-lg font-bold">
          Jogar contra o computador
        </h2>

        <p className="mb-1.5 text-sm font-semibold">Suas peças</p>
        <div className="mb-4 grid grid-cols-3 gap-2">
          {(
            [
              ['w', '♔ Brancas'],
              ['b', '♚ Pretas'],
              ['aleatoria', '🎲 Sorteio'],
            ] as const
          ).map(([c, label]) => (
            <button key={c} className={chip(prefs.color === c)} onClick={() => setPrefs({ ...prefs, color: c })} aria-pressed={prefs.color === c}>
              {label}
            </button>
          ))}
        </div>

        <p className="mb-1.5 text-sm font-semibold">Nível do computador</p>
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {BOT_LEVELS.map((l) => (
            <button
              key={l.level}
              className={chip(prefs.level === l.level) + ' text-left'}
              onClick={() => setPrefs({ ...prefs, level: l.level })}
              aria-pressed={prefs.level === l.level}
            >
              <span className="block font-bold">Nível {l.level}</span>
              <span className="block text-xs text-stone-600 dark:text-stone-300">
                {l.name} · {l.rating}
              </span>
            </button>
          ))}
        </div>
        <p className="mb-1.5 text-sm font-semibold">Tempo para cada lado</p>
        <div className="mb-4 grid grid-cols-4 gap-2">
          {TIMES.map((m) => (
            <button key={m} className={chip((prefs.minutes ?? 0) === m)} onClick={() => setPrefs({ ...prefs, minutes: m })} aria-pressed={(prefs.minutes ?? 0) === m}>
              {m ? `${m} min` : 'Livre'}
            </button>
          ))}
        </div>
        <p className="mb-4 text-xs text-stone-500 dark:text-stone-400">
          Os ratings são aproximados. Até o nível 7, o computador comete erros, mas só nos níveis 1 e 2 deixa peças de graça; no 8, joga com tudo. O tutor comenta seus
          lances durante a partida; use 💡 Dica quando travar.
        </p>

        <div className="flex justify-end gap-2">
          <button onClick={() => setOpen(false)} className="rounded-lg px-4 py-2 hover:bg-stone-100 dark:hover:bg-stone-700">
            Cancelar
          </button>
          <button onClick={begin} className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700">
            Começar
          </button>
        </div>
      </div>
    </div>
  );
}
