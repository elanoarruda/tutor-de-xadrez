import { create } from 'zustand';
import { getPref, listExercises, listGames, setPref } from '../store/persistence';
import { sessionQueue, useExercise } from '../store/exerciseStore';
import { usePuzzles } from '../store/puzzleStore';
import { findPatterns } from '../coach/patterns';
import { THEME_TO_PUZZLES } from '../puzzles/puzzle';
import { DAILY_ERRORS, DAILY_LABEL, DAILY_PUZZLES, dayKey, type DailyPref } from './daily';

interface DailyState {
  pref: DailyPref | null;
  load: () => Promise<DailyPref>;
  /** Começa (ou retoma) o treino: erros vencidos primeiro, depois os puzzles. */
  start: () => Promise<boolean>;
  startPuzzles: () => Promise<boolean>;
}

const save = (pref: DailyPref) => {
  useDaily.setState({ pref });
  setPref('daily', pref).catch(() => {});
};

export const useDaily = create<DailyState>((set, get) => ({
  pref: null,
  load: async () => {
    const pref = (await getPref('daily').catch(() => undefined)) ?? { days: [] };
    set({ pref });
    return pref;
  },
  start: async () => {
    const pref = await get().load();
    if (pref.errorsDone !== dayKey()) {
      const errors = (await listExercises().catch(() => [])).filter((e) => e.kind !== 'abertura');
      const queue = sessionQueue(errors, Date.now()).slice(0, DAILY_ERRORS);
      if (queue.length) {
        useExercise.getState().start(queue, DAILY_LABEL);
        return true;
      }
    }
    return get().startPuzzles();
  },
  startPuzzles: async () => {
    // Dois puzzles do seu erro mais comum e o resto misturado
    const top = findPatterns(await listGames().catch(() => [])).top;
    return usePuzzles.getState().start([], DAILY_LABEL, { n: DAILY_PUZZLES, focus: top ? THEME_TO_PUZZLES[top.theme] : [] });
  },
}));

useExercise.subscribe((s, prev) => {
  if (s.finished && !prev.finished && s.label === DAILY_LABEL) save({ ...(useDaily.getState().pref ?? { days: [] }), errorsDone: dayKey() });
});
usePuzzles.subscribe((s, prev) => {
  if (!s.finished || prev.finished || s.label !== DAILY_LABEL) return;
  const pref = useDaily.getState().pref ?? { days: [] };
  const today = dayKey();
  if (!pref.days.includes(today)) save({ ...pref, days: [...pref.days, today].slice(-800) });
});
