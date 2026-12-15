import { useGame } from '../store/gameStore';
import { useUi } from '../store/uiStore';
import { useReview } from '../coach/useReview';
import { useAnalysisHidden } from '../store/training';
import { CLASS_INFO, isMistake } from '../coach/classify';
import { explainMistake } from '../coach/explainMistake';
import { positionalFindings } from '../coach/positional';
import { moveLabel } from '../lib/game';
import { sanPt } from '../lib/notation';
import ClassBadge from './ClassBadge';

/** Comentário do tutor sobre o seu último lance, durante a partida contra o computador. */
export default function TutorComment() {
  const bot = useGame((s) => s.bot);
  const moves = useGame((s) => s.moves);
  const atEnd = useGame((s) => s.cursor === s.moves.length);
  const pending = useGame((s) => s.pendingPly !== null);
  const setTab = useUi((s) => s.setTab);
  const hidden = useAnalysisHidden();
  const { reviews } = useReview();
  if (!bot || !atEnd || pending) return null;

  const player = bot.color === 'w' ? 'b' : 'w';
  let idx = moves.length - 1;
  while (idx >= 0 && moves[idx].color !== player) idx--;
  if (idx < 0) return null;
  const m = moves[idx];
  const r = reviews[idx];
  const label = moveLabel({ ...m, san: sanPt(m.san) });

  if (!r)
    return <p className="text-sm text-stone-500 dark:text-stone-400">🧑‍🏫 O tutor está avaliando {label}…</p>;

  const serious = isMistake(r.cls);
  // No modo treino, durante a sua vez, mostramos só a categoria (sem entregar ameaças da posição atual)
  const detail = hidden
    ? null
    : serious
      ? (() => {
          const e = explainMistake(r, moves);
          return `${e.why}${e.better ? ` Melhor era ${e.better.text}.` : ''}`;
        })()
      : positionalFindings(moves, idx).find((f) => f.good)?.what ?? null;

  return (
    <div
      className={`rounded-lg border p-2.5 text-sm ${
        serious ? 'border-orange-300 bg-orange-50 dark:border-orange-800 dark:bg-orange-950/40' : 'border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-800'
      }`}
    >
      <p className="flex items-center gap-2 font-semibold">
        🧑‍🏫 <ClassBadge cls={r.cls} /> Seu lance {label}: {CLASS_INFO[r.cls].label}
      </p>
      {detail && <p className="mt-1">{detail}</p>}
      {serious && !hidden && (
        <button onClick={() => setTab('analise')} className="mt-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400">
          Ver explicação completa →
        </button>
      )}
    </div>
  );
}
