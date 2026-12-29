import { create } from 'zustand';

export type Theme = 'claro' | 'escuro';
export type PanelTab = 'analise' | 'dicas' | 'abertura' | 'lances' | 'revisao';

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem('tutor-tema');
    if (saved === 'claro' || saved === 'escuro') return saved;
  } catch {
    /* sem storage */
  }
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
}

interface UiState {
  theme: Theme;
  tab: PanelTab;
  pgnDialogOpen: boolean;
  computerDialogOpen: boolean;
  /** Editor de posição ("Montar posição"). */
  editorOpen: boolean;
  setEditorOpen: (open: boolean) => void;
  /** "Ler livro": diagrama e lances pela câmera. */
  bookOpen: boolean;
  setBookOpen: (open: boolean) => void;
  savedGamesOpen: boolean;
  setSavedGamesOpen: (open: boolean) => void;
  aboutOpen: boolean;
  setAboutOpen: (open: boolean) => void;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  setComputerDialogOpen: (open: boolean) => void;
  /** Modo treino: esconde avaliação até o jogador confirmar o lance. */
  training: boolean;
  setTraining: (v: boolean) => void;
  setTheme: (t: Theme) => void;
  setTab: (t: PanelTab) => void;
  setPgnDialogOpen: (open: boolean) => void;
}

export const useUi = create<UiState>((set) => ({
  theme: initialTheme(),
  tab: 'lances',
  pgnDialogOpen: false,
  computerDialogOpen: false,
  editorOpen: false,
  setEditorOpen: (editorOpen) => set({ editorOpen }),
  bookOpen: false,
  setBookOpen: (bookOpen) => set({ bookOpen }),
  savedGamesOpen: false,
  setSavedGamesOpen: (savedGamesOpen) => set({ savedGamesOpen }),
  aboutOpen: false,
  setAboutOpen: (aboutOpen) => set({ aboutOpen }),
  settingsOpen: false,
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setComputerDialogOpen: (computerDialogOpen) => set({ computerDialogOpen }),
  training: (() => {
    try {
      return localStorage.getItem('tutor-treino') === '1';
    } catch {
      return false;
    }
  })(),
  setTraining: (training) => {
    try {
      localStorage.setItem('tutor-treino', training ? '1' : '0');
    } catch {
      /* sem storage */
    }
    set({ training });
  },
  setTheme: (theme) => {
    try {
      localStorage.setItem('tutor-tema', theme);
    } catch {
      /* sem storage */
    }
    set({ theme });
  },
  setTab: (tab) => set({ tab }),
  setPgnDialogOpen: (pgnDialogOpen) => set({ pgnDialogOpen }),
}));
