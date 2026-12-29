import { create } from 'zustand';
import { getPref, setPref } from '../store/persistence';
import { BASIC_LESSONS, type BasicLesson } from './lessons';

/** Progresso das lições do básico e a lição aberta. */
interface BasicsState {
  progress: Record<string, { done: boolean }>;
  loaded: boolean;
  open: string | null;
  load: () => Promise<void>;
  start: (id: string) => void;
  close: () => void;
  complete: (id: string) => void;
}

export const useBasics = create<BasicsState>((set, get) => ({
  progress: {},
  loaded: false,
  open: null,
  load: async () => {
    if (get().loaded) return;
    const p = await getPref('basics').catch(() => undefined);
    set({ progress: { ...p, ...get().progress }, loaded: true });
  },
  start: (open) => set({ open }),
  close: () => set({ open: null }),
  complete: (id) => {
    const progress = { ...get().progress, [id]: { done: true } };
    set({ progress });
    setPref('basics', progress).catch(() => {});
  },
}));

/** Próxima lição não concluída (ou null se terminou todas). */
export function nextLesson(progress: Record<string, { done: boolean }>, list: BasicLesson[] = BASIC_LESSONS): string | null {
  return list.find((l) => !progress[l.id]?.done)?.id ?? null;
}
