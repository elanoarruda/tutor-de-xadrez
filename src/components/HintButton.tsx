import { selectFen, useGame } from '../store/gameStore';
import { useAnalysis } from '../store/analysisStore';
import { useAnalysisHidden } from '../store/training';
import { useHint } from '../coach/useHint';
import LinePreview from './LinePreview';

const LABELS = ['💡 Dica', '💡 Mais uma dica', '💡 Mostrar a solução', '💡 Dica completa'];

/**
 * Dicas progressivas em 3 níveis:
 * 1) pergunta guia (não entrega o lance); 2) pista concreta + destaque; 3) solução com seta e explicação.
 * Ao lado, "Ver melhor lance" liga/desliga a seta verde do melhor lance em todas as posições.
 */
export default function HintButton({ detailed = false, allowArrow = true }: { detailed?: boolean; allowArrow?: boolean }) {
  const fen = useGame(selectFen);
  const countHint = useGame((s) => s.countHint);
  const hintsUsed = useGame((s) => s.hintsUsed);
  const nextHint = useAnalysis((s) => s.nextHint);
  const showBest = useAnalysis((s) => s.showBest);
  const setShowBest = useAnalysis((s) => s.setShowBest);
  const hidden = useAnalysisHidden();
  const orientation = useGame((s) => s.orientation);
  const { hint, level, ready, over } = useHint();
  if (over) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <button
          onClick={() => countHint(nextHint(fen))}
          disabled={!ready || level >= 3}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-400 py-2.5 font-semibold text-stone-900 hover:bg-amber-300 active:scale-[0.98] disabled:opacity-50"
        >
          {LABELS[level]}
          {!ready && <span className="text-xs font-normal">(calculando…)</span>}
          {ready && level < 3 && <span className="text-xs font-normal">({level + 1}/3)</span>}
        </button>
        {allowArrow && (
        <button
          onClick={() => {
            if (!showBest) countHint(3);
            setShowBest(!showBest);
          }}
          disabled={hidden}
          aria-pressed={showBest}
          title={hidden ? 'No modo treino, a seta aparece depois que você confirma o lance' : 'Mostra a seta do melhor lance em todas as posições'}
          className={`rounded-lg px-3 py-2.5 text-sm font-semibold active:scale-[0.98] disabled:opacity-50 ${
            showBest
              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
              : 'bg-stone-200 text-stone-800 hover:bg-stone-300 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700'
          }`}
        >
          {showBest ? '✓ Seta ligada' : '➡️ Ver melhor lance'}
        </button>
        )}
      </div>
      {allowArrow && showBest && !hidden && level < 3 && (
        <div className="space-y-1 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-50" aria-live="polite">
          {hint ? (
            <>
              <p className="font-semibold">➡️ {hint.solution.text}</p>
              <p>
                <span className="font-semibold">Por quê: </span>
                {hint.solution.why}
              </p>
              <p className="italic">💡 Para levar para outras partidas: {hint.solution.principle}</p>
              <LinePreview fen={fen} pv={hint.solution.pv} orientation={orientation} />
            </>
          ) : (
            <p>Calculando o melhor lance…</p>
          )}
        </div>
      )}
      {hint && level >= 1 && (
        <div className="space-y-1.5 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-900/30 dark:text-amber-50" aria-live="polite">
          {(detailed || level === 1) && <p>🤔 {hint.question}</p>}
          {level >= 2 && (detailed || level === 2) && (
            <p>
              🔎 {hint.clue} <span className="text-xs opacity-80">(toque de novo para ver a seta com a solução)</span>
            </p>
          )}
          {level >= 3 && (
            <>
              <p className="font-semibold">✅ {hint.solution.text}</p>
              <p>{hint.solution.why}</p>
              <p className="italic">💡 Princípio: {hint.solution.principle}</p>
              <LinePreview fen={fen} pv={hint.solution.pv} orientation={orientation} />
            </>
          )}
        </div>
      )}
      {hintsUsed > 0 && !detailed && (
        <p className="text-right text-xs text-stone-500 dark:text-stone-400">Dicas usadas nesta partida: {hintsUsed}</p>
      )}
    </div>
  );
}
