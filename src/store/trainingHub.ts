import { create } from 'zustand';

export type HubTab = 'basico' | 'armadilhas' | 'erros' | 'puzzles' | 'finais' | 'aberturas';

/** Centro de treino ("🎯 Treinar"): aberto/fechado e aba atual. */
export const useTraining = create<{ open: (tab?: HubTab) => void; close: () => void; isOpen: boolean; tab: HubTab; setTab: (t: HubTab) => void }>((set) => ({
  isOpen: false,
  tab: 'basico',
  open: (tab) => set((s) => ({ isOpen: true, tab: tab ?? s.tab })),
  close: () => set({ isOpen: false }),
  setTab: (tab) => set({ tab }),
}));
