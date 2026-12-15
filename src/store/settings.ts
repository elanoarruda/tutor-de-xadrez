import { create } from 'zustand';

const KEY = 'tutor-ajustes';

interface Settings {
  sound: boolean;
  vibration: boolean;
}

function load(): Settings {
  const base = { sound: true, vibration: true };
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return { sound: p.sound !== false, vibration: p.vibration !== false };
  } catch {
    return base;
  }
}

/** Ajustes do aparelho (som e vibração). */
export const useSettings = create<Settings>(load);

useSettings.subscribe((s) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ sound: s.sound, vibration: s.vibration }));
  } catch {
    /* sem storage */
  }
});
