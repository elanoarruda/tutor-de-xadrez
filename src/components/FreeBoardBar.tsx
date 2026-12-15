import { useState } from 'react';
import { useGame } from '../store/gameStore';
import { useUi } from '../store/uiStore';

/** Tabuleiro livre: desfazer, nova posição e registrar a desistência de um dos lados. */
export default function FreeBoardBar() {
  const mode = useGame((s) => s.mode);
  const moves = useGame((s) => s.moves);
  const resigned = useGame((s) => s.resigned);
  const { undo, newGame, resignSide, unresign } = useGame();
  const setTab = useUi((s) => s.setTab);
  const [asking, setAsking] = useState(false);
  if (mode !== 'livre' || moves.length === 0) return null;

  const btn = 'rounded-lg bg-stone-200 px-3 py-1.5 text-sm dark:bg-stone-800';
  if (resigned)
    return (
      <div className="flex flex-wrap gap-2 px-4 md:px-0">
        <button onClick={() => setTab('revisao')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white">
          📊 Ver revisão da partida
        </button>
        <button onClick={unresign} className={btn}>
          ↶ Retomar partida
        </button>
        <button onClick={() => newGame('livre')} className={btn}>
          Nova partida
        </button>
      </div>
    );

  return (
    <div className="flex flex-wrap items-center gap-2 px-4 md:px-0">
      <button onClick={undo} className={btn}>
        ↶ Desfazer lance
      </button>
      <button onClick={() => newGame('livre')} className={btn}>
        Nova posição inicial
      </button>
      {asking ? (
        <span className="flex flex-wrap items-center gap-2 rounded-lg bg-red-50 px-2 py-1 text-sm dark:bg-red-950/40" role="alertdialog" aria-label="Registrar desistência">
          Quem desistiu?
          {(['w', 'b'] as const).map((c) => (
            <button
              key={c}
              onClick={() => {
                setAsking(false);
                resignSide(c);
              }}
              className="rounded-lg bg-red-600 px-3 py-1 font-semibold text-white hover:bg-red-700"
            >
              {c === 'w' ? 'Brancas' : 'Pretas'}
            </button>
          ))}
          <button onClick={() => setAsking(false)} className="rounded-lg px-2 py-1 hover:bg-red-100 dark:hover:bg-red-900/40">
            Cancelar
          </button>
        </span>
      ) : (
        <button onClick={() => setAsking(true)} className={btn}>
          🏳 Desistir
        </button>
      )}
    </div>
  );
}
