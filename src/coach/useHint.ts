import { useMemo } from 'react';
import { selectFen, useGame } from '../store/gameStore';
import { QUICK_DEPTH, selectAnalysisFor, selectHintLevel, useAnalysis } from '../store/analysisStore';
import { buildHint, type Hint } from './hints';
import { Chess } from 'chess.js';
import { useThreat } from './useThreat';

/** Dica da posição exibida (null enquanto o motor não tem resultado suficiente). */
export function useHint(): { hint: Hint | null; level: number; ready: boolean; over: boolean } {
  const fen = useGame(selectFen);
  const moves = useGame((s) => s.moves);
  const cursor = useGame((s) => s.cursor);
  const analysis = useAnalysis(selectAnalysisFor(fen));
  const level = useAnalysis(selectHintLevel(fen));
  const best = analysis?.lines[0];
  const ready = !!best && (analysis!.depth >= QUICK_DEPTH || analysis!.done);
  const over = useMemo(() => new Chess(fen).isGameOver(), [fen]);
  const { threat } = useThreat(fen);
  // Congelamos a dica na primeira linha "pronta" para o texto não mudar a cada profundidade
  const bestKey = ready ? best!.pv[0] : '';
  const threatKey = threat?.uci ?? '';
  const hint = useMemo(
    () => (ready && best ? buildHint(fen, best, moves.slice(0, cursor), threat) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fen, bestKey, ready, threatKey],
  );
  return { hint, level, ready, over };
}
