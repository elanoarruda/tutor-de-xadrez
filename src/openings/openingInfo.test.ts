import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { OPENING_INFO, openingInfoFor } from './openingInfo';
import { OPENING_FAMILIES_PT } from './openingNamesPtBR';

describe('conteúdo "Sobre esta abertura"', () => {
  it('cobre pelo menos 20 aberturas', () => {
    expect(Object.keys(OPENING_INFO).length).toBeGreaterThanOrEqual(20);
  });

  it('toda chave corresponde a uma família traduzida', () => {
    for (const k of Object.keys(OPENING_INFO)) expect(OPENING_FAMILIES_PT[k.split(':')[0]], k).toBeDefined();
  });

  it.each(Object.entries(OPENING_INFO).flatMap(([k, v]) => v.traps.map((t) => [k, t.name, t.moves] as const)))(
    'armadilha válida: %s — %s',
    (_k, _name, moves) => {
      const c = new Chess();
      c.loadPgn(moves); // lança erro se algum lance for ilegal
      expect(c.history().length).toBeGreaterThan(3);
    },
  );

  it('mates anunciados terminam mesmo em xeque-mate', () => {
    for (const v of Object.values(OPENING_INFO))
      for (const t of v.traps)
        if (t.moves.trim().endsWith('#')) {
          const c = new Chess();
          c.loadPgn(t.moves);
          expect(c.isCheckmate(), t.name).toBe(true);
        }
  });

  it('procura do mais específico para a família', () => {
    expect(openingInfoFor('Italian Game: Two Knights Defense, Fried Liver Attack')?.key).toBe('Italian Game');
    expect(openingInfoFor("Queen's Gambit Declined: Exchange Variation")?.key).toBe("Queen's Gambit Declined");
    expect(openingInfoFor('Bongcloud Attack')).toBeNull();
  });
});
