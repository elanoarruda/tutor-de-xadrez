import { describe, expect, it } from 'vitest';
import { buildHint } from './hints';
import { buildChecklist } from './checklist';
import { moveText } from './describe';
import { parsePgn, START_FEN } from '../lib/game';
import { ACCEPTANCE_PGN } from '../test/fixtures';
import type { EngineLine } from '../engine/types';

const line = (pv: string[], score: EngineLine['score'] = { type: 'cp', value: 300 }): EngineLine => ({ multipv: 1, depth: 18, score, pv });
const game = parsePgn(ACCEPTANCE_PGN);

describe('moveText (peças por extenso)', () => {
  it('descreve em português', () => {
    const fen39 = game.moves[76].fenBefore; // antes de 39.Rc6+
    expect(moveText(fen39, 'c4c6')).toBe('Tc6+ (torre para c6, com xeque)');
    expect(moveText(game.moves[47].fenBefore, 'f6a1')).toBe('Bxa1 (bispo captura a torre em a1)');
    expect(moveText(START_FEN, 'g1f3')).toBe('Cf3 (cavalo para f3)');
  });
});

describe('dicas progressivas', () => {
  it('39.Tc6+ da partida: espeto/xeque que ganha a torre de g5', () => {
    const m = game.moves[76];
    const h = buildHint(m.fenBefore, line(['c4c6', 'f6e7', 'f4g5', 'f7f6'], { type: 'cp', value: 540 }), game.moves.slice(0, 76));
    expect(h.question).not.toContain('Tc6'); // nível 1 não entrega o lance
    expect(h.clueSquares).toContain('c4');
    expect(h.solution.text).toBe('Melhor lance: Tc6+ (torre para c6, com xeque).');
    expect(h.solution.why).toContain('ganha 5 pontos de material');
  });

  it('garfo de cavalo vira pista "procure um garfo de cavalo"', () => {
    const h = buildHint('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', line(['b5c7', 'e8d7', 'c7a8']));
    expect(h.question).toMatch(/xeque, captura ou ameaça/);
    expect(h.clue).toContain('um garfo de cavalo');
    expect(h.solution.why).toContain('Garfo de cavalo');
  });

  it('peça atacada: pergunta sobre a ameaça do adversário', () => {
    const h = buildHint('4k3/8/8/8/8/2n5/8/1R2K3 w - - 0 1', line(['b1b7']));
    expect(h.question).toMatch(/ameaça algo/);
    expect(h.solution.why).toMatch(/Tira da linha de fogo/);
  });

  it('mate em 2 vira pista de mate', () => {
    const h = buildHint('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', line(['a1a8'], { type: 'mate', value: 1 }));
    expect(h.question).toMatch(/xeque forçado/);
    expect(h.clue).toContain('mate em 1');
    expect(h.solution.why).toBe('É xeque-mate imediato.');
  });

  it('abertura sem tática: princípio de desenvolvimento', () => {
    const h = buildHint(START_FEN, line(['g1f3', 'd7d5'], { type: 'cp', value: 20 }));
    expect(h.question).toMatch(/desenvolveu/);
    expect(h.solution.principle).toMatch(/desenvolva/i);
  });
});

describe('checklist de pensamento', () => {
  it('aponta a ameaça do último lance e a peça em perigo', () => {
    // Depois de 38...Kf6?? (vez das brancas), e depois de 39.Tc6+ (vez das pretas)
    const after39 = game.moves[76];
    const items = buildChecklist(after39.fenAfter, after39);
    expect(items).toHaveLength(5);
    expect(items[0].answer.join(' ')).toMatch(/xeque/i);
  });
  it('lista xeques e capturas (CCT)', () => {
    const items = buildChecklist('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', null);
    expect(items[1].answer[0]).toContain('Cc7+');
  });
  it('plano da fase', () => {
    expect(buildChecklist(START_FEN, null)[4].answer[0]).toMatch(/^Abertura/);
  });
});
