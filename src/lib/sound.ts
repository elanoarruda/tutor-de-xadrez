export type Cue = 'lance' | 'captura' | 'xeque' | 'fim';

let ctx: AudioContext | null = null;

/** Batida curta de madeira: um tom grave que some rápido. */
function knock(c: AudioContext, at: number, freq: number, gain: number, len = 0.09) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, at);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.5, at + len);
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + len);
  osc.connect(g).connect(c.destination);
  osc.start(at);
  osc.stop(at + len);
}

/** Sons gerados na hora: não há arquivos para baixar e funcionam offline. */
export function playCue(cue: Cue) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const t = ctx.currentTime + 0.01;
    if (cue === 'lance') knock(ctx, t, 320, 0.35);
    if (cue === 'captura') {
      knock(ctx, t, 420, 0.45);
      knock(ctx, t + 0.06, 220, 0.45, 0.12);
    }
    if (cue === 'xeque') {
      knock(ctx, t, 620, 0.35);
      knock(ctx, t + 0.11, 820, 0.35, 0.14);
    }
    if (cue === 'fim') [392, 494, 587].forEach((f, i) => knock(ctx!, t + i * 0.14, f, 0.35, 0.3));
  } catch {
    /* sem áudio neste navegador */
  }
}

const PATTERN: Record<Cue, number | number[]> = { lance: 12, captura: 30, xeque: [25, 50, 25], fim: [60, 60, 60] };

export function vibrate(cue: Cue) {
  try {
    navigator.vibrate?.(PATTERN[cue]);
  } catch {
    /* sem vibração */
  }
}
