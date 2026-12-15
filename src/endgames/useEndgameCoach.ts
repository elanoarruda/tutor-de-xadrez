import { useEffect } from 'react';
import { create } from 'zustand';
import { selectFen, useGame } from '../store/gameStore';
import { getPref, setPref } from '../store/persistence';
import { coachComment, lessonStatus, LESSONS } from './lessons';

/** Comentários do tutor durante a lição (o mais recente primeiro). */
export const useEndgameNotes = create<{ notes: string[]; progress: Record<string, { done: boolean; best?: number }> }>(() => ({
  notes: [],
  progress: {},
}));

export async function loadEndgameProgress() {
  try {
    const p = await getPref('endgames');
    if (p) useEndgameNotes.setState({ progress: p });
  } catch {
    /* sem IndexedDB */
  }
}

/** Começa (ou recomeça) uma lição: o jogador tem as brancas; o computador defende com força máxima. */
export function startLesson(id: string) {
  const l = LESSONS.find((x) => x.id === id);
  if (!l) return;
  useEndgameNotes.setState({ notes: [] });
  useGame.getState().startComputerGame('w', 8, l.fen, l.id);
}

/** Acompanha a lição: objetivo, limite de lances, afogamento e dicas de técnica. */
export function useEndgameCoach() {
  const lessonId = useGame((s) => s.lesson);
  const moves = useGame((s) => s.moves);
  const fen = useGame(selectFen);
  const result = useGame((s) => s.lessonResult);

  useEffect(() => {
    if (!lessonId || result) return;
    const lesson = LESSONS.find((l) => l.id === lessonId);
    if (!lesson) return;
    const g = useGame.getState();
    if (g.cursor !== g.moves.length) return;
    const playerMoves = moves.filter((m) => m.color === 'w').length;
    const promoted = moves.some((m) => m.color === 'w' && m.promotion);
    const last = moves[moves.length - 1];
    if (last?.color === 'w') {
      const note = coachComment(lesson, last.fenBefore, last.fenAfter);
      if (note) useEndgameNotes.setState((s) => ({ notes: [note, ...s.notes].slice(0, 5) }));
    }
    const st = lessonStatus(lesson, fen, playerMoves, promoted);
    if (st.state === 'jogando') return;
    g.setLessonResult({ state: st.state, reason: st.reason ?? '' });
    if (st.state === 'sucesso') {
      const progress = useEndgameNotes.getState().progress;
      const prev = progress[lesson.id];
      const updated = { ...progress, [lesson.id]: { done: true, best: Math.min(prev?.best ?? Infinity, playerMoves) } };
      useEndgameNotes.setState({ progress: updated });
      setPref('endgames', updated).catch(() => {});
    }
  }, [lessonId, moves, fen, result]);
}
