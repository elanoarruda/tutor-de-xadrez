import { describe, expect, it } from 'vitest';
import { materialFromFen } from './material';
import { parsePgn, START_FEN } from './game';
import { ACCEPTANCE_PGN } from '../test/fixtures';

describe('materialFromFen', () => {
  it('posição inicial: nada capturado, material igual', () => {
    const m = materialFromFen(START_FEN);
    expect(m.capturedBy).toEqual({ w: [], b: [] });
    expect(m.points).toEqual({ w: 39, b: 39 });
    expect(m.diff).toBe(0);
  });

  it('conta capturas e vantagem', () => {
    // Brancas sem o cavalo de g1; pretas sem os peões d7 e e7
    const m = materialFromFen('rnbqkbnr/ppp2ppp/8/8/8/8/PPPPPPPP/RNBQKB1R w KQkq - 0 1');
    expect(m.capturedBy.w).toEqual(['p', 'p']);
    expect(m.capturedBy.b).toEqual(['n']);
    expect(m.diff).toBe(-1);
  });

  it('promoção não conta como peão capturado', () => {
    // Brancas com 2 damas e 7 peões (um promoveu); pretas sem dama
    const m = materialFromFen('rnb1kbnr/pppppppp/8/8/8/8/1PPPPPPP/RNBQKBQR w KQkq - 0 1');
    expect(m.capturedBy.b).toEqual(['n']);
    expect(m.capturedBy.w).toEqual(['q']);
    expect(m.points).toEqual({ w: 44, b: 30 }); // brancas: 2 damas, 1 cavalo, 7 peões; pretas: sem dama
    expect(m.diff).toBe(14);
  });

  it('partida do critério de aceite: brancas ficam com torre a menos depois de 24...Bxa1', () => {
    const g = parsePgn(ACCEPTANCE_PGN);
    const afterBxa1 = g.moves[24 * 2 - 1]; // 24...Bxa1
    expect(afterBxa1.san).toBe('Bxa1');
    const m = materialFromFen(afterBxa1.fenAfter);
    expect(m.capturedBy.b).toContain('r');
    expect(m.diff).toBeLessThan(0);
  });
});
