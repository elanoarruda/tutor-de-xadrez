export type Cue = 'lance' | 'captura' | 'roque' | 'xeque' | 'promocao' | 'fim' | 'mate';
export type SoundStyle = 'madeira' | 'macio' | 'marcante';

export const SOUND_STYLES: { id: SoundStyle; label: string }[] = [
  { id: 'madeira', label: 'Madeira' },
  { id: 'macio', label: 'Macio' },
  { id: 'marcante', label: 'Marcante' },
];

/** Ressonâncias da peça batendo no tabuleiro: frequência (Hz), volume e duração (s). */
interface Wood {
  modes: [number, number, number][];
  /** Estalo do contato: volume, duração (s) e brilho (0 a 1). */
  click: [number, number, number];
}

const WOOD: Record<SoundStyle, Wood> = {
  madeira: {
    modes: [[210, 0.55, 0.022], [540, 0.8, 0.017], [1180, 0.5, 0.011], [2050, 0.28, 0.007], [3400, 0.12, 0.004]],
    click: [0.5, 0.0016, 0.55],
  },
  macio: {
    modes: [[165, 0.8, 0.03], [390, 0.6, 0.02], [820, 0.22, 0.01]],
    click: [0.22, 0.0025, 0.2],
  },
  marcante: {
    modes: [[260, 0.5, 0.024], [760, 0.8, 0.018], [1650, 0.6, 0.012], [2900, 0.4, 0.008], [4700, 0.2, 0.004]],
    click: [0.8, 0.0013, 0.8],
  },
};

/** Soma uma batida de madeira em `out`. `pitch` > 1 deixa a batida mais aguda. */
function hit(out: Float32Array, rate: number, at: number, wood: Wood, gain: number, pitch = 1) {
  const start = Math.round(at * rate);
  const n = Math.min(out.length - start, Math.round(0.2 * rate));
  const [cGain, cDecay, bright] = wood.click;
  // Ruído com semente fixa: o mesmo som sempre
  let seed = 12345;
  let low = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    seed = (seed * 16807) % 2147483647;
    low += bright * ((seed / 1073741823.5 - 1) - low);
    let v = cGain * low * Math.exp(-t / cDecay);
    for (const [f, a, d] of wood.modes) v += a * Math.sin(2 * Math.PI * f * pitch * t) * Math.exp(-t / d);
    out[start + i] += v * gain * Math.min(1, t / 0.0004);
  }
}

/** Nota suave (xeque, promoção e fim de partida). */
function note(out: Float32Array, rate: number, at: number, freq: number, gain: number, decay: number) {
  const start = Math.round(at * rate);
  for (let i = start; i < out.length; i++) {
    const t = (i - start) / rate;
    const body = Math.sin(2 * Math.PI * freq * t) + 0.22 * Math.sin(2 * Math.PI * freq * 2 * t) * Math.exp(-t / (decay * 0.4));
    out[i] += gain * body * Math.exp(-t / decay) * Math.min(1, t / 0.004);
  }
}

const LENGTH: Record<Cue, number> = { lance: 0.25, captura: 0.3, roque: 0.4, xeque: 0.55, promocao: 0.7, fim: 1.4, mate: 2 };

/** Gera as amostras do som (função pura, para poder testar sem áudio). */
export function renderCue(cue: Cue, style: SoundStyle, rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(LENGTH[cue] * rate));
  const w = WOOD[style];
  if (cue === 'lance' || cue === 'xeque' || cue === 'promocao') {
    hit(out, rate, 0, w, 0.8);
    // A peça assenta logo depois de tocar a casa
    hit(out, rate, 0.042, w, 0.1, 1.15);
  }
  if (cue === 'captura') {
    // Peça contra peça (agudo) e, em seguida, a peça na casa
    hit(out, rate, 0, w, 0.75, 1.55);
    hit(out, rate, 0.048, w, 0.9, 0.92);
  }
  if (cue === 'roque') {
    hit(out, rate, 0, w, 0.75);
    hit(out, rate, 0.13, w, 0.8, 0.9);
  }
  if (cue === 'xeque') note(out, rate, 0.05, 880, 0.2, 0.11);
  if (cue === 'promocao') [523.25, 659.25, 783.99].forEach((f, i) => note(out, rate, 0.06 + i * 0.07, f, 0.16, 0.13));
  if (cue === 'mate') {
    // Batida forte do lance final e, logo depois, um acorde que sobe
    hit(out, rate, 0, w, 1, 0.85);
    hit(out, rate, 0.05, w, 0.2, 1.1);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(out, rate, 0.16 + i * 0.075, f, 0.15, 0.45));
  }
  if (cue === 'fim') [392, 493.88, 587.33, 783.99].forEach((f, i) => note(out, rate, i * 0.09, f, 0.17, 0.32));

  // Reflexos curtos, como numa sala: tiram o aspecto seco de som sintético
  const dry = out.slice();
  for (const [delay, g] of [[0.011, 0.14], [0.019, 0.1], [0.031, 0.06]]) {
    const d = Math.round(delay * rate);
    let lp = 0;
    for (let i = d; i < out.length; i++) {
      lp += 0.35 * (dry[i - d] - lp);
      out[i] += lp * g;
    }
  }
  // Volume igual em todos os sons, sem estourar, e final sem clique
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const fade = Math.round(0.02 * rate);
  const level = (cue === 'fim' || cue === 'mate' ? 0.55 : cue === 'captura' ? 0.85 : 0.7) / (peak || 1);
  for (let i = 0; i < out.length; i++) out[i] *= level * Math.min(1, (out.length - 1 - i) / fade);
  return out;
}

let ctx: AudioContext | null = null;
const buffers = new Map<string, AudioBuffer>();

/** Sons gerados na hora: não há arquivos para baixar e funcionam offline. */
export function playCue(cue: Cue, style: SoundStyle = 'madeira') {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') void ctx.resume();
    const key = `${style}:${cue}`;
    let buf = buffers.get(key);
    if (!buf) {
      const data = renderCue(cue, style, ctx.sampleRate);
      buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buf.copyToChannel(data, 0);
      buffers.set(key, buf);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    // Pequena variação, para lances seguidos não soarem idênticos
    if (cue === 'lance' || cue === 'captura') src.playbackRate.value = 0.97 + Math.random() * 0.06;
    src.connect(ctx.destination);
    src.start();
  } catch {
    /* sem áudio neste navegador */
  }
}

const PATTERN: Record<Cue, number | number[]> = {
  lance: 12,
  captura: 30,
  roque: [12, 110, 12],
  xeque: [25, 50, 25],
  promocao: [15, 60, 30],
  fim: [60, 60, 60],
  mate: [80, 50, 40, 50, 160],
};

export function vibrate(cue: Cue) {
  try {
    navigator.vibrate?.(PATTERN[cue]);
  } catch {
    /* sem vibração */
  }
}
