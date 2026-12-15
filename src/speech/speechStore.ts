import { create } from 'zustand';
import { useGame } from '../store/gameStore';
import { getPref, setPref } from '../store/persistence';
import { speak, stopSpeaking } from './speak';

export interface NarrationItem {
  /** Cursor para mostrar (quantidade de lances aplicados); null = só falar (introdução/fim). */
  cursor: number | null;
  text: string;
}

interface SpeechState {
  rate: number;
  voiceURI: string;
  /** Falar o comentário do lance ao navegar (e o do tutor durante a partida). */
  autoSpeak: boolean;
  narrating: boolean;
  paused: boolean;
  items: NarrationItem[];
  pos: number;
  mode: 'principais' | 'todos';
  setRate: (r: number) => void;
  setVoice: (v: string) => void;
  setAutoSpeak: (v: boolean) => void;
  loadPrefs: () => Promise<void>;
  start: (items: NarrationItem[], mode: 'principais' | 'todos') => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  /** Pula para o item seguinte/anterior. */
  skip: (delta: 1 | -1) => void;
}

let runId = 0;

async function playFrom(pos: number) {
  const id = ++runId;
  const st = useSpeech.getState;
  for (let i = pos; i < st().items.length; i++) {
    if (id !== runId) return;
    useSpeech.setState({ pos: i });
    const item = st().items[i];
    if (item.cursor !== null) useGame.getState().goTo(item.cursor);
    await speak(item.text, { rate: st().rate, voiceURI: st().voiceURI });
    if (id !== runId) return;
    await new Promise((r) => setTimeout(r, 450));
  }
  if (id === runId) useSpeech.setState({ narrating: false, paused: false });
}

function savePrefs() {
  const { rate, voiceURI, autoSpeak } = useSpeech.getState();
  setPref('speech', { rate, voiceURI, autoSpeak }).catch(() => {});
}

export const useSpeech = create<SpeechState>((set, get) => ({
  rate: 1,
  voiceURI: '',
  autoSpeak: false,
  narrating: false,
  paused: false,
  items: [],
  pos: 0,
  mode: 'principais',
  setRate: (rate) => {
    set({ rate });
    savePrefs();
  },
  setVoice: (voiceURI) => {
    set({ voiceURI });
    savePrefs();
  },
  setAutoSpeak: (autoSpeak) => {
    set({ autoSpeak });
    if (!autoSpeak) stopSpeaking();
    savePrefs();
  },
  loadPrefs: async () => {
    try {
      const p = await getPref('speech');
      if (p) set({ rate: p.rate ?? 1, voiceURI: p.voiceURI ?? '', autoSpeak: !!p.autoSpeak });
    } catch {
      /* sem IndexedDB */
    }
  },
  start: (items, mode) => {
    set({ items, mode, narrating: true, paused: false, pos: 0 });
    void playFrom(0);
  },
  pause: () => {
    runId++;
    stopSpeaking();
    set({ paused: true });
  },
  resume: () => {
    set({ paused: false });
    void playFrom(get().pos);
  },
  stop: () => {
    runId++;
    stopSpeaking();
    set({ narrating: false, paused: false, items: [], pos: 0 });
  },
  skip: (delta) => {
    const pos = Math.max(0, Math.min(get().items.length - 1, get().pos + delta));
    runId++;
    stopSpeaking();
    set({ pos, paused: false });
    void playFrom(pos);
  },
}));
