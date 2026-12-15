import { useEffect } from 'react';
import { useGame } from '../store/gameStore';
import { QUICK_DEPTH, selectAnalysisFor, useAnalysis } from '../store/analysisStore';
import { useExercise } from '../store/exerciseStore';
import { gradeWithAnalysis, quickGrade } from './exercises';
import { evalPosition } from './review';
import { positionKey } from '../engine/pv';

/**
 * Corrige o lance do exercício: aceito/mesmo erro na hora; senão espera a análise ao vivo
 * da posição resultante (profundidade ≥ 12) e mede a queda de chance de vitória.
 */
export function useExerciseGrading() {
  const mode = useGame((s) => s.mode);
  const move = useGame((s) => (s.mode === 'exercicio' && s.moves.length === 1 ? s.moves[0] : null));
  const status = useExercise((s) => s.status);
  const ex = useExercise((s) => s.queue[s.index]);
  const analysis = useAnalysis(selectAnalysisFor(move?.fenAfter ?? ''));

  useEffect(() => {
    if (mode !== 'exercicio' || !move || !ex) return;
    if (status !== 'pensando' && status !== 'avaliando') return;
    const quick = quickGrade(ex, move.uci);
    if (quick) {
      useExercise.getState().finishAttempt(quick);
      return;
    }
    // Mate/empate no tabuleiro não precisam de motor
    const terminal = evalPosition(move.fenAfter, (f) => useAnalysis.getState().results[positionKey(f)] ?? null);
    if (terminal?.terminal) {
      const g = gradeWithAnalysis(ex, move.uci, null, terminal.win);
      if (g) useExercise.getState().finishAttempt(g);
      return;
    }
    if (status === 'pensando') useExercise.getState().setEvaluating();
    if (analysis && (analysis.depth >= QUICK_DEPTH || analysis.done)) {
      const before = useAnalysis.getState().results[positionKey(ex.fen)] ?? null;
      const g = gradeWithAnalysis(ex, move.uci, analysis, undefined, before);
      if (g) useExercise.getState().finishAttempt(g);
    }
  }, [mode, move, status, ex, analysis]);
}
