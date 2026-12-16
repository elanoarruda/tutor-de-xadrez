import { selectFen, useGame } from '../store/gameStore';
import { QUICK_DEPTH, selectAnalysisFor, selectHintLevel, useAnalysis } from '../store/analysisStore';
import { buildHint, type Hint } from './hints';
import { positionFacts } from './positionFacts';
import { useThreat } from './useThreat';
import { adviceLine } from './advice';
import { positionKey } from '../engine/pv';
import type { PositionAnalysis } from '../engine/types';

/**
 * Linha a recomendar na posição exibida (seta, dica e lista usam a mesma).
 * Em exercícios e puzzles vale sempre a melhor do motor, porque há uma solução certa.
 */
function currentAdvice(analysis: PositionAnalysis) {
  const { moves, cursor, mode, startFen } = useGame.getState();
  if (mode === 'exercicio' || mode === 'puzzle') return analysis.lines[0] ?? null;
  return adviceLine(analysis, new Set([startFen, ...moves.slice(0, cursor).map((m) => m.fenAfter)].map(positionKey)));
}
let lastAdvice: { analysis: PositionAnalysis; gameId: string; cursor: number; line: ReturnType<typeof currentAdvice> } | null = null;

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
  const cursor = useGame((s) => s.cursor);
  const ready = !!analysis?.lines[0] && (analysis.depth >= QUICK_DEPTH || analysis.done);
  const over = positionFacts(fen).gameOver;
  const { threat } = useThreat(fen, wanted);

  let best: ReturnType<typeof currentAdvice> = null;
  if (wanted && ready) {
    if (lastAdvice?.analysis !== analysis || lastAdvice.gameId !== gameId || lastAdvice.cursor !== cursor)
      lastAdvice = { analysis, gameId, cursor, line: currentAdvice(analysis) };
    best = lastAdvice.line;
  }
  let hint: Hint | null = null;
  if (wanted && ready && best) {
    // O texto não muda a cada profundidade: só quando troca o lance ou quando a análise termina
    const key = [gameId, fen, best.pv[0], threat?.uci ?? '', analysis.done].join('|');
    if (last?.key !== key) {
      const { moves, cursor } = useGame.getState();
      last = { key, hint: buildHint(fen, best, moves.slice(0, cursor), threat) };
    }
    hint = last.hint;
  }
  return { hint, level, ready, over };
}
