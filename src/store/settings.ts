import { create } from 'zustand';
import { SOUND_STYLES, type SoundStyle } from '../lib/sound';

const KEY = 'tutor-ajustes';

interface Settings {
  sound: boolean;
  vibration: boolean;
  soundStyle: SoundStyle;
}

function load(): Settings {
  const base: Settings = { sound: true, vibration: true, soundStyle: 'madeira' };
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return {
      sound: p.sound !== false,
      vibration: p.vibration !== false,
      soundStyle: SOUND_STYLES.some((s) => s.id === p.soundStyle) ? p.soundStyle! : base.soundStyle,
    };
  } catch {
    return base;
  }
}

/** Ajustes do aparelho (som e vibração). */
export const useSettings = create<Settings>(load);

useSettings.subscribe((s) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* sem storage */
  }
});
