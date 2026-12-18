import { describe, expect, it } from 'vitest';
import { renderCue, SOUND_STYLES, type Cue } from './sound';

const CUES: Cue[] = ['lance', 'captura', 'roque', 'xeque', 'promocao', 'fim', 'mate'];

describe('sons das peças', () => {
  it('todos têm som, não estouram e terminam em silêncio', () => {
    for (const { id } of SOUND_STYLES)
      for (const cue of CUES) {
        const s = renderCue(cue, id, 44100);
        const peak = s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
        expect(peak).toBeGreaterThan(0.4);
        expect(peak).toBeLessThanOrEqual(0.9);
        expect(Math.abs(s[s.length - 1])).toBeLessThan(1e-6);
      }
  });

  it('o lance é uma batida curta: quase toda a energia sai nos primeiros 60 ms', () => {
    const s = renderCue('lance', 'madeira', 44100);
    const energy = (a: Float32Array) => a.reduce((e, v) => e + v * v, 0);
    expect(energy(s.slice(0, 44100 * 0.06)) / energy(s)).toBeGreaterThan(0.95);
  });
});
