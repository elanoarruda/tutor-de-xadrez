import { useGame } from '../store/gameStore';
import { sanPt } from '../lib/notation';
import { moveLabel } from '../lib/game';

/** Modo treino: confirmar ou voltar o lance antes de ver a análise. */
export default function ConfirmBar() {
  const pending = useGame((s) => s.pendingPly);
  const moves = useGame((s) => s.moves);
  const setPending = useGame((s) => s.setPending);
  const undo = useGame((s) => s.undo);
  if (pending === null) return null;
  const m = moves[pending - 1];
  if (!m) return null;
  return (
    <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-2 text-sm dark:bg-emerald-950/50" role="status">
      <span className="flex-1">
        Você jogou <strong>{moveLabel({ ...m, san: sanPt(m.san) })}</strong>. Confirma?
      </span>
      <button onClick={undo} className="rounded-lg bg-white px-3 py-1.5 font-medium shadow-sm dark:bg-stone-800">
        ↶ Voltar
      </button>
      <button onClick={() => setPending(null)} className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white">
        ✓ Confirmar
      </button>
    </div>
  );
}
