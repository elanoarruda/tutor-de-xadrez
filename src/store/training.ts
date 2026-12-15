import { useGame, selectFen } from './gameStore';
import { useUi } from './uiStore';
import { useExercise } from './exerciseStore';
import { usePuzzles } from './puzzleStore';

/**
 * Modo treino: a análise fica escondida enquanto é a vez do jogador pensar
 * (ou enquanto o lance dele aguarda confirmação). O jogador é o lado de baixo do tabuleiro.
 * Partidas importadas (revisão) não são afetadas.
 */
export function useAnalysisHidden(): boolean {
  const training = useUi((s) => s.training);
  const mode = useGame((s) => s.mode);
  const pending = useGame((s) => s.pendingPly !== null);
  const orientation = useGame((s) => s.orientation);
  const turn = useGame((s) => selectFen(s).split(' ')[1]);
  const exRevealed = useExercise((s) => s.status === 'certo' || s.status === 'errado' || s.showSolution);
  const pzRevealed = usePuzzles((s) => s.status !== 'pensando');
  if (mode === 'exercicio') return !exRevealed;
  if (mode === 'puzzle') return !pzRevealed;
  if (!training || mode === 'pgn') return false;
  return pending || turn === (orientation === 'white' ? 'w' : 'b');
}
