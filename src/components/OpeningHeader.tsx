import { useOpening } from '../openings/useOpening';
import { useGame } from '../store/gameStore';
import { useUi } from '../store/uiStore';
import { moveLabel } from '../lib/game';
import { sanPt } from '../lib/notation';

/** Faixa no topo: ECO + nome da abertura em português, com o original em inglês. */
export default function OpeningHeader() {
  const { current, leftBookPly } = useOpening();
  const moves = useGame((s) => s.moves);
  const setTab = useUi((s) => s.setTab);
  if (!current) return null;
  const left = leftBookPly !== null ? moves[leftBookPly] : null;

  return (
    <button
      onClick={() => setTab('abertura')}
      className="block w-full rounded-lg bg-white px-3 py-1.5 text-left shadow-sm hover:bg-stone-50 dark:bg-stone-800 dark:hover:bg-stone-700"
      title="Ver detalhes da abertura"
    >
      <span className="flex items-baseline gap-2">
        <span className="rounded bg-stone-200 px-1.5 font-mono text-xs font-bold dark:bg-stone-700">{current.eco}</span>
        <span className="truncate text-sm font-semibold">{current.pt}</span>
      </span>
      <span className="flex justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
        <span className="truncate">{current.en}</span>
        {left && (
          <span className="shrink-0 font-medium text-amber-700 dark:text-amber-400">
            fora da teoria: {moveLabel({ ...left, san: sanPt(left.san) })}
          </span>
        )}
      </span>
    </button>
  );
}
