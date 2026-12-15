import { selectFen, useGame } from '../store/gameStore';
import { QUICK_DEPTH, selectAnalysisFor, selectHintLevel, useAnalysis } from '../store/analysisStore';
import { buildHint, type Hint } from './hints';
import { positionFacts } from './positionFacts';
import { useThreat } from './useThreat';

/** Última dica montada, compartilhada entre o tabuleiro (seta e destaques) e o botão de dica (texto). */
let last: { key: string; hint: Hint } | null = null;

/**
 * Dica da posição exibida (null enquanto o motor não tem resultado suficiente).
 * Só é montada quando vai aparecer (dica pedida ou seta ligada): o cálculo é caro e pesaria em cada lance.
 */
export function useHint(): { hint: Hint | null; level: number; ready: boolean; over: boolean } {
  const fen = useGame(selectFen);
  const gameId = useGame((s) => s.gameId);
  const analysis = useAnalysis(selectAnalysisFor(fen));
  const level = useAnalysis(selectHintLevel(fen));
  const wanted = useAnalysis((s) => s.showBest) || level > 0;
  const best = analysis?.lines[0];
  const ready = !!best && (analysis!.depth >= QUICK_DEPTH || analysis!.done);
  const over = positionFacts(fen).gameOver;
  const { threat } = useThreat(fen, wanted);

  let hint: Hint | null = null;
  if (wanted && ready && best) {
    // Congelamos a dica na primeira linha "pronta" para o texto não mudar a cada profundidade
    const key = [gameId, fen, best.pv[0], threat?.uci ?? ''].join('|');
    if (last?.key !== key) {
      const { moves, cursor } = useGame.getState();
      last = { key, hint: buildHint(fen, best, moves.slice(0, cursor), threat) };
    }
    hint = last.hint;
  }
  return { hint, level, ready, over };
}
