import { create } from 'zustand';
import { useGame } from './gameStore';
import { useAnalysis } from './analysisStore';
import { getPref, setPref } from './persistence';
import { restoreLastGame } from './restore';
import { decodeDb, puzzleStart, selectPuzzles, updateRating, type Puzzle, type PuzzleDb } from '../puzzles/puzzle';

export type PuzzleStatus = 'pensando' | 'resolvido' | 'errado' | 'solucao';

interface PuzzleState {
  all: Puzzle[] | null;
  rating: number;
  solved: string[];
  active: boolean;
  label: string;
  queue: Puzzle[];
  index: number;
  status: PuzzleStatus;
  /** Resultado da 1ª tentativa do puzzle atual (o que conta para o rating). */
  first: 'ok' | 'dica' | 'falhou' | null;
  results: { id: string; first: 'ok' | 'dica' | 'falhou' }[];
  ratingAtStart: number;
  finished: boolean;

  load: () => Promise<Puzzle[]>;
  /** `focus`: temas que ganham até 2 puzzles garantidos na sessão. */
  start: (themes: string[], label: string, opts?: { n?: number; focus?: string[] }) => Promise<boolean>;
  markCorrectStep: (done: true) => void;
  markWrong: () => void;
  retry: () => void;
  showSolution: () => void;
  next: () => void;
  exit: () => void;
}

let loading: Promise<Puzzle[]> | null = null;

function loadCurrent(p: Puzzle) {
  useAnalysis.setState({ hint: { key: '', level: 0 }, showBest: false });
  const s = puzzleStart(p);
  useGame.getState().startPuzzle(p.fen, s.color);
  // O lance do adversário aparece com animação
  setTimeout(() => useGame.getState().playMove(p.moves[0]), 600);
}

export const usePuzzles = create<PuzzleState>((set, get) => ({
  all: null,
  rating: 800,
  solved: [],
  active: false,
  label: '',
  queue: [],
  index: 0,
  status: 'pensando',
  first: null,
  results: [],
  ratingAtStart: 800,
  finished: false,

  load: () => {
    if (!loading)
      loading = Promise.all([import('../puzzles/puzzles.json'), getPref('puzzleRating').catch(() => undefined), getPref('puzzleSolved').catch(() => undefined)]).then(
        ([m, r, solved]) => {
          const all = decodeDb(m.default as unknown as PuzzleDb);
          set({ all, rating: r ?? 800, solved: solved ?? [] });
          return all;
        },
      );
    return loading;
  },

  start: async (themes, label, { n = 10, focus = [] } = {}) => {
    const all = await get().load();
    const { rating } = get();
    const avoid = new Set(get().solved);
    const focused = focus.length ? selectPuzzles(all, focus, rating, avoid, 2) : [];
    focused.forEach((p) => avoid.add(p.id));
    const queue = [...focused, ...selectPuzzles(all, themes, rating, avoid, n - focused.length)].sort((a, b) => a.rating - b.rating);
    if (!queue.length) return false;
    set({ active: true, label, queue, index: 0, status: 'pensando', first: null, results: [], ratingAtStart: get().rating, finished: false });
    loadCurrent(queue[0]);
    return true;
  },

  markCorrectStep: () => {
    const s = get();
    const p = s.queue[s.index];
    let { rating, results, first } = s;
    if (!first) {
      // Com dica: conta como resolvido, mas sem mexer no rating
      first = useGame.getState().hintsUsed > 0 ? 'dica' : 'ok';
      if (first === 'ok') rating = updateRating(rating, p.rating, 1);
      results = [...results, { id: p.id, first }];
      const solved = [...s.solved.filter((x) => x !== p.id), p.id].slice(-1000);
      set({ solved });
      setPref('puzzleRating', rating).catch(() => {});
      setPref('puzzleSolved', solved).catch(() => {});
    }
    set({ status: 'resolvido', rating, results, first });
  },

  markWrong: () => {
    const s = get();
    const p = s.queue[s.index];
    if (!s.first) {
      const rating = updateRating(s.rating, p.rating, 0);
      setPref('puzzleRating', rating).catch(() => {});
      set({ rating, first: 'falhou', results: [...s.results, { id: p.id, first: 'falhou' }] });
    }
    set({ status: 'errado' });
  },

  retry: () => {
    useGame.getState().undo();
    set({ status: 'pensando' });
  },

  showSolution: () => {
    const s = get();
    const p = s.queue[s.index];
    if (!s.first) {
      const rating = updateRating(s.rating, p.rating, 0);
      setPref('puzzleRating', rating).catch(() => {});
      set({ rating, first: 'falhou', results: [...s.results, { id: p.id, first: 'falhou' }] });
    }
    // Volta para o último ponto correto e joga o resto da solução, lance a lance
    const g = useGame.getState();
    if (s.status === 'errado') g.undo();
    set({ status: 'solucao' });
    const played = useGame.getState().moves.length;
    p.moves.slice(played).forEach((u, k) => setTimeout(() => useGame.getState().playMove(u), 500 * (k + 1)));
  },

  next: () => {
    const s = get();
    const index = s.index + 1;
    if (index >= s.queue.length) {
      set({ finished: true, index });
      return;
    }
    set({ index, status: 'pensando', first: null });
    loadCurrent(s.queue[index]);
  },

  exit: () => {
    set({ active: false, finished: false, queue: [], index: 0 });
    void restoreLastGame();
  },
}));
