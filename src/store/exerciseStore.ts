import { create } from 'zustand';
import { useGame } from './gameStore';
import { selectHintLevel, useAnalysis } from './analysisStore';
import { listExercises, saveExercise } from './persistence';
import { restoreLastGame } from './restore';
import { attemptResult, schedule, sessionQueue, type AttemptResult, type Exercise, type Grade } from '../coach/exercises';

export type ExStatus = 'pensando' | 'avaliando' | 'certo' | 'errado';

interface ExerciseState {
  /** Tela inicial "Meus erros" aberta. */
  homeOpen: boolean;
  all: Exercise[] | null;
  /** Sessão em andamento. */
  active: boolean;
  /** Nome da sessão (ex.: "Treino do dia"). */
  label: string;
  queue: Exercise[];
  index: number;
  status: ExStatus;
  grade: Grade | null;
  /** Resultado da 1ª tentativa do exercício atual (o que conta para a repetição espaçada). */
  firstResult: AttemptResult | null;
  showSolution: boolean;
  results: AttemptResult[];
  finished: boolean;

  openHome: () => Promise<void>;
  closeHome: () => void;
  start: (queue: Exercise[], label?: string) => void;
  finishAttempt: (grade: Grade) => void;
  setEvaluating: () => void;
  retry: () => void;
  revealSolution: () => void;
  next: () => void;
  exit: () => Promise<void>;
}

function resetHints() {
  useAnalysis.setState({ hint: { key: '', level: 0 }, showBest: false });
}

function load(ex: Exercise) {
  resetHints();
  useGame.getState().startExercise(ex.fen, ex.color);
}

export const useExercise = create<ExerciseState>((set, get) => ({
  homeOpen: false,
  all: null,
  active: false,
  label: '',
  queue: [],
  index: 0,
  status: 'pensando',
  grade: null,
  firstResult: null,
  showSolution: false,
  results: [],
  finished: false,

  openHome: async () => {
    set({ homeOpen: true, all: null });
    try {
      set({ all: await listExercises() });
    } catch {
      set({ all: [] });
    }
  },
  closeHome: () => set({ homeOpen: false }),

  start: (queue, label = '') => {
    if (!queue.length) return;
    set({ homeOpen: false, active: true, label, queue, index: 0, status: 'pensando', grade: null, firstResult: null, showSolution: false, results: [], finished: false });
    load(queue[0]);
  },

  setEvaluating: () => set({ status: 'avaliando' }),

  finishAttempt: (grade) => {
    const s = get();
    const ex = s.queue[s.index];
    if (!ex) return;
    let firstResult = s.firstResult;
    let results = s.results;
    if (!firstResult) {
      const hintLevel = selectHintLevel(ex.fen)(useAnalysis.getState());
      firstResult = attemptResult(grade.correct, hintLevel, !!grade.offBook);
      results = [...results, firstResult];
      const updated = schedule(ex, firstResult);
      const queue = s.queue.map((q, i) => (i === s.index ? updated : q));
      set({ queue });
      saveExercise(updated).catch(() => {});
    }
    set({ status: grade.correct ? 'certo' : 'errado', grade, firstResult, results });
  },

  retry: () => {
    useGame.getState().undo();
    set({ status: 'pensando', grade: null, showSolution: false });
  },

  revealSolution: () => {
    const s = get();
    const ex = s.queue[s.index];
    if (!ex) return;
    if (useGame.getState().moves.length) useGame.getState().undo();
    if (!s.firstResult) {
      const updated = schedule(ex, 'errou');
      saveExercise(updated).catch(() => {});
      set({ firstResult: 'errou', results: [...s.results, 'errou'], queue: s.queue.map((q, i) => (i === s.index ? updated : q)) });
    }
    set({ showSolution: true, status: 'pensando', grade: null });
  },

  next: () => {
    const s = get();
    const index = s.index + 1;
    if (index >= s.queue.length) {
      set({ finished: true, index });
      return;
    }
    set({ index, status: 'pensando', grade: null, firstResult: null, showSolution: false });
    load(s.queue[index]);
  },

  exit: async () => {
    set({ active: false, finished: false, queue: [], index: 0 });
    await restoreLastGame();
  },
}));

export { sessionQueue };
