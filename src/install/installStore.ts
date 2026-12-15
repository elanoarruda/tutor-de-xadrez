import { create } from 'zustand';

/** Evento do Chrome/Edge que permite abrir a janela de instalação a partir de um botão nosso. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type Platform = 'ios' | 'android' | 'computador';

/** iPadOS se apresenta como Mac: o que o diferencia é a tela de toque. */
export function detectPlatform(ua: string, touchPoints: number): Platform {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'ios';
  return /Android/.test(ua) ? 'android' : 'computador';
}

/** Passo a passo para quando o navegador não oferece a instalação automática. */
export const STEPS: Record<Platform, string[]> = {
  ios: [
    'Abra esta página no Safari.',
    'Toque em Compartilhar (o quadrado com uma seta para cima). Se não aparecer, toque antes em ⋯.',
    'Role as opções e toque em "Adicionar à Tela de Início".',
    'Confirme em "Adicionar".',
  ],
  android: ['Abra esta página no Chrome.', 'Toque no menu ⋮, no canto superior direito.', 'Toque em "Instalar app" ou "Adicionar à tela inicial".', 'Confirme.'],
  computador: [
    'Abra esta página no Edge ou no Chrome.',
    'Clique no ícone de instalar, no fim da barra de endereço.',
    'Se ele não aparecer, procure a opção de instalar no menu do navegador.',
  ],
};

const DISMISSED_KEY = 'tutor-instalar-dispensado';
const inBrowser = typeof window !== 'undefined';

function isInstalled(): boolean {
  if (!inBrowser) return false;
  return matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function wasDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

interface InstallState {
  installed: boolean;
  event: InstallPromptEvent | null;
  platform: Platform;
  /** O usuário fechou o convite (a opção continua na tela "Sobre"). */
  dismissed: boolean;
  stepsOpen: boolean;
  install: () => Promise<void>;
  dismiss: () => void;
  closeSteps: () => void;
}

export const useInstall = create<InstallState>((set, get) => ({
  installed: isInstalled(),
  event: null,
  platform: inBrowser ? detectPlatform(navigator.userAgent, navigator.maxTouchPoints) : 'computador',
  dismissed: wasDismissed(),
  stepsOpen: false,
  install: async () => {
    const ev = get().event;
    if (!ev) return set({ stepsOpen: true });
    set({ event: null }); // cada evento só pode ser usado uma vez
    try {
      await ev.prompt();
      await ev.userChoice;
    } catch {
      set({ stepsOpen: true });
    }
  },
  dismiss: () => {
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      /* sem storage */
    }
    set({ dismissed: true });
  },
  closeSteps: () => set({ stepsOpen: false }),
}));

// O evento pode chegar antes de o React montar: por isso é ouvido aqui, ao carregar o módulo.
if (inBrowser) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    useInstall.setState({ event: e as InstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => useInstall.setState({ installed: true, event: null, stepsOpen: false }));
}
