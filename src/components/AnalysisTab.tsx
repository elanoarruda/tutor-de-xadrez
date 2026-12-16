import { selectFen, useGame } from '../store/gameStore';
import { LIVE_DEPTH, QUICK_DEPTH, selectAnalysisFor, useAnalysis } from '../store/analysisStore';
import { formatPv, pvToSan } from '../engine/pv';
import { formatScore } from '../engine/winChance';
import { describeScore } from '../engine/describe';
import { gameStatus } from '../lib/game';
import { linePt } from '../lib/notation';
import MoveVerdict from './MoveVerdict';
import { useAnalysisHidden } from '../store/training';
import Checklist from './Checklist';
import { useHint } from '../coach/useHint';
import { useThreat } from '../coach/useThreat';
import { useSuggestionsAllowed } from '../store/suggestions';

export default function AnalysisTab() {
  const fen = useGame(selectFen);
  const analysis = useAnalysis(selectAnalysisFor(fen));
  const status = useAnalysis((s) => s.status);
  const showBest = useAnalysis((s) => s.showBest);
  const setShowBest = useAnalysis((s) => s.setShowBest);
  const over = gameStatus(fen);
  const hidden = useAnalysisHidden();
  const { threat } = useThreat(fen);
  const allowSuggestions = useSuggestionsAllowed();
  const { hint, ready } = useHint();
  const pickUci = hint?.solution.uci;

  if (over)
    return (
      <div className="space-y-3 p-4">
        <p className="font-semibold">{over}</p>
        <MoveVerdict />
      </div>
    );
  if (hidden)
    return (
      <div className="space-y-3 p-4">
        <p className="rounded-lg bg-emerald-50 p-3 text-sm dark:bg-emerald-950/40">
          🎯 <strong>Modo treino:</strong> pense antes de olhar. Use o checklist abaixo; a análise aparece depois que você confirmar o seu lance.
        </p>
        <Checklist defaultOpen />
      </div>
    );
  if (status === 'erro')
    return (
      <p className="p-4 text-sm text-red-600 dark:text-red-400">
        Não foi possível carregar o motor Stockfish neste navegador.
      </p>
    );

  const best = analysis?.lines[0];
  const depth = analysis?.depth ?? 0;
  const quick = depth >= QUICK_DEPTH;

  return (
    <div className="space-y-3 p-4">
      <MoveVerdict />
      {threat && allowSuggestions && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900 dark:bg-red-950/40 dark:text-red-100" role="status">
          ⚠️ <strong>Ameaça:</strong> {threat.text}
        </p>
      )}
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <p className="text-2xl font-bold tabular-nums">{best ? formatScore(best.score) : '…'}</p>
          <p className="text-sm text-stone-600 dark:text-stone-300">
            {best ? describeScore(best.score) : status === 'carregando' ? 'Carregando o Stockfish…' : 'Calculando…'}
          </p>
        </div>
        <p className="text-right text-xs text-stone-500 dark:text-stone-400" aria-live="polite">
          {analysis?.done ? `Profundidade ${depth}` : depth > 0 ? `Calculando… ${depth}/${LIVE_DEPTH}` : ''}
          {!quick && depth > 0 && <span className="block">análise preliminar</span>}
        </p>
      </div>

      <button
        onClick={() => setShowBest(!showBest)}
        disabled={!best}
        className="w-full rounded-lg bg-emerald-600 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {showBest ? 'Ocultar melhor lance' : '👀 Mostrar melhor lance'}
      </button>

      {!showBest && (
        <p className="text-sm text-stone-500 dark:text-stone-400">
          O melhor lance fica oculto para você tentar encontrá-lo primeiro. Pense, jogue, e depois compare.
        </p>
      )}

      {showBest && !ready && <p className="text-sm text-stone-500 dark:text-stone-400">Calculando o melhor lance…</p>}
      {showBest && ready && best && pickUci && pickUci !== best.pv[0] && (
        <p className="text-sm text-stone-600 dark:text-stone-300">
          ⭐ é o lance recomendado: vale praticamente o mesmo e é mais simples do que a primeira opção do motor, que entrega material ou repete a posição.
        </p>
      )}
      {showBest && ready && analysis && (
        <ol className="space-y-1.5">
          {analysis.lines.map((l) => {
            const sans = pvToSan(fen, l.pv, 8);
            return (
              <li key={l.multipv} className="flex gap-2 rounded-lg bg-stone-100 p-2 text-sm dark:bg-stone-900">
                <span
                  className={`w-12 shrink-0 rounded px-1 text-center font-mono font-bold ${
                    (l.score.type === 'mate' ? l.score.value > 0 : l.score.value >= 0)
                      ? 'bg-stone-50 text-stone-900'
                      : 'bg-stone-800 text-stone-50'
                  }`}
                >
                  {formatScore(l.score)}
                </span>
                <span className="font-mono">
                  {l.pv[0] === (pickUci ?? best?.pv[0]) ? <strong>⭐ {linePt(formatPv(fen, sans))}</strong> : linePt(formatPv(fen, sans))}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
