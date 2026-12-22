import { describe, expect, it } from 'vitest';
import { lineSteps } from './LinePreview';

describe('lineSteps', () => {
  it('percorre a linha e numera os lances', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const s = lineSteps(fen, ['e2e4', 'e7e5', 'g1f3']);
    expect(s.map((x) => x.san)).toEqual(['e4', 'e5', 'Nf3']);
    expect(s.map((x) => [x.num, x.white])).toEqual([[1, true], [1, false], [2, true]]);
    expect(s[2].fen.split(' ')[0]).toBe('rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R');
  });
  it('para no primeiro lance inválido', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(lineSteps(fen, ['e2e4', 'e2e4', 'g1f3'])).toHaveLength(1);
  });
});
