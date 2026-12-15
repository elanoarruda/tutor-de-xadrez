import { useEffect } from 'react';
import { useGame } from '../store/gameStore';
import { usePuzzles } from '../store/puzzleStore';
import { isPuzzleMoveCorrect } from './puzzle';

/**
 * Confere cada lance do jogador no puzzle. Lances do jogador são os de índice ímpar em `moves`
 * (o índice 0 é o lance do adversário que abre o puzzle).
 */
export function usePuzzleFlow() {
  const mode = useGame((s) => s.mode);
  const moves = useGame((s) => s.moves);
  const status = usePuzzles((s) => s.status);
  const p = usePuzzles((s) => s.queue[s.index]);

  useEffect(() => {
    if (mode !== 'puzzle' || !p || status !== 'pensando') return;
    const j = moves.length - 1;
    if (j < 1 || j % 2 === 0) return; // ainda não é um lance do jogador
    const last = moves[j];
    const ok = isPuzzleMoveCorrect(last.fenBefore, p.moves, j, last.uci);
    if (!ok) {
      usePuzzles.getState().markWrong();
      return;
    }
    if (j === p.moves.length - 1 || last.san.includes('#')) {
      usePuzzles.getState().markCorrectStep(true);
      return;
    }
    // Lance certo no meio da solução: o adversário responde
    const reply = p.moves[j + 1];
    const t = setTimeout(() => {
      const g = useGame.getState();
      if (g.mode === 'puzzle' && g.moves.length === j + 1) g.playMove(reply);
    }, 450);
    return () => clearTimeout(t);
  }, [mode, moves, status, p]);
}
