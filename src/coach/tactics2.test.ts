import { describe, expect, it } from 'vitest';
import { parseBoard } from './attacks';
import { backRankWeak, deflectionInLine, moveTactics, overloadedPieces, trappedPieces } from './tactics';
import { tacticText } from './describe';
import { buildHint } from './hints';
import { parsePgn } from '../lib/game';
import { ACCEPTANCE_PGN } from '../test/fixtures';

describe('peça presa', () => {
  it('bispo em h7 preso depois de ...g6', () => {
    expect(trappedPieces(parseBoard('6k1/5p1B/6p1/8/8/8/8/4K3 w - - 0 1'), 'w')).toEqual(['h7']);
  });
  it('o lance ...g6 cria o tema "presa"', () => {
    const t = moveTactics('6k1/5ppB/8/8/8/8/8/4K3 b - - 0 1', 'g7g6').find((x) => x.theme === 'presa')!;
    expect(t.targets).toEqual(['h7']);
    expect(tacticText(t, '6k1/5p1B/6p1/8/8/8/8/4K3 w - - 0 2')).toBe('Prende o bispo de h7: fica atacado e sem nenhuma casa segura para fugir.');
  });
  it('peça atacada mas com fuga não está presa', () => {
    expect(trappedPieces(parseBoard('6k1/5p1B/8/8/8/8/8/4K3 w - - 0 1'), 'w')).toEqual([]);
  });
});

describe('peça sobrecarregada', () => {
  const FEN = '7k/3q4/2n1n3/1B6/8/8/8/4R1K1 w - - 0 1';
  it('a dama de d7 é o único defensor dos dois cavalos atacados', () => {
    expect(overloadedPieces(parseBoard(FEN), 'b')).toEqual([{ defender: 'd7', targets: ['c6', 'e6'] }]);
  });
  it('Bxc6 explora a sobrecarga', () => {
    const t = moveTactics(FEN, 'b5c6').find((x) => x.theme === 'sobrecarga')!;
    expect(t.behind).toBe('d7');
    expect(t.targets).toEqual(['e6']);
  });
});

describe('mate do corredor', () => {
  const FEN = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1';
  it('rei preso na fileira de trás', () => {
    expect(backRankWeak(parseBoard(FEN), 'b')).toBe(true);
    expect(backRankWeak(parseBoard('6k1/5pp1/7p/8/8/8/5PPP/R5K1 w - - 0 1'), 'b')).toBe(false); // ...h6 deu casa de fuga
  });
  it('Ta8# é identificado como mate do corredor', () => {
    const t = moveTactics(FEN, 'a1a8', { givesMate: true })[0];
    expect(t.variant).toBe('corredor');
    expect(tacticText(t, '')).toContain('mate do corredor');
  });
  it('dica nomeia o mate do corredor', () => {
    const h = buildHint(FEN, { multipv: 1, depth: 18, score: { type: 'mate', value: 1 }, pv: ['a1a8'] });
    expect(h.solution.why).toBe('É xeque-mate imediato.');
  });
});

describe('desvio de defensor', () => {
  it('39.Tc6+ desvia o rei de f6, que defendia a torre de g5 (partida do critério)', () => {
    const g = parsePgn(ACCEPTANCE_PGN);
    const fen = g.moves[75].fenAfter; // depois de 38...Kf6
    expect(deflectionInLine(fen, ['c4c6', 'f6e7', 'f4g5'])).toEqual({
      forcing: 'c4c6',
      defender: 'f6',
      defenderType: 'k',
      target: 'g5',
      targetType: 'r',
    });
  });
  it('dica com desvio', () => {
    const g = parsePgn(ACCEPTANCE_PGN);
    const fen = g.moves[75].fenAfter;
    const h = buildHint(fen, { multipv: 1, depth: 18, score: { type: 'cp', value: 540 }, pv: ['c4c6', 'f6e7', 'f4g5'] });
    expect(h.clue).toContain('um desvio de defensor');
    expect(h.solution.why).toContain('Desvio: o lance obriga o rei de f6 a sair, e a torre de g5 fica sem defesa.');
  });
  it('sem lance forçante não é desvio', () => {
    expect(deflectionInLine('6k1/8/8/8/8/8/8/R5K1 w - - 0 1', ['a1a2', 'g8f8', 'a2a8'])).toBeNull();
  });
});

import { reviewMoves } from './review';
import { explainMistake } from './explainMistake';
import { buildChecklist } from './checklist';
import { positionKey } from '../engine/pv';
import type { EngineLine, PositionAnalysis } from '../engine/types';

const an = (fen: string, score: EngineLine['score'], pv: string[]): PositionAnalysis => ({
  fen,
  depth: 18,
  done: true,
  lines: [{ multipv: 1, depth: 18, score, pv }],
});

describe('novos temas nas explicações de erro', () => {
  it('38...Kf6: o texto nomeia o desvio do rei', () => {
    const g = parsePgn(ACCEPTANCE_PGN);
    const kf6 = g.moves[75];
    const store: Record<string, PositionAnalysis> = {
      [positionKey(kf6.fenBefore)]: an(kf6.fenBefore, { type: 'cp', value: -431 }, ['g5b5', 'f4f3']),
      [positionKey(kf6.fenAfter)]: an(kf6.fenAfter, { type: 'cp', value: 540 }, ['c4c6', 'f6e7', 'f4g5']),
    };
    const e = explainMistake(reviewMoves(g.startFen, g.moves, (f) => store[positionKey(f)] ?? an(f, { type: 'cp', value: 0 }, ['a1a1']))[75]!, g.moves);
    expect(e.theme).toBe('desvio');
    expect(e.why).toContain('39. Tc6+ — Desvio: o lance obriga o rei de f6 a sair, e a torre de g5 fica sem defesa.');
  });

  it('tirar a torre da defesa da fileira de trás leva ao mate do corredor', () => {
    // A torre de b2 defendia a fileira de trás (Tb8); depois de ...Tc2 o bispo de c6 corta a volta e Ta8 é mate
    const g = parsePgn('[SetUp "1"]\n[FEN "6k1/5ppp/2B5/8/8/8/1r3PPP/R5K1 b - - 0 30"]\n\n30... Rc2');
    const m = g.moves[0];
    const store: Record<string, PositionAnalysis> = {
      [positionKey(m.fenBefore)]: an(m.fenBefore, { type: 'cp', value: 0 }, ['g8f8']),
      [positionKey(m.fenAfter)]: an(m.fenAfter, { type: 'mate', value: 1 }, ['a1a8']),
    };
    const e = explainMistake(reviewMoves(g.startFen, g.moves, (f) => store[positionKey(f)] ?? null)[0]!, g.moves);
    expect(e.theme).toBe('mate-corredor');
    expect(e.why).toContain('mate do corredor');
    expect(e.principle).toMatch(/casa de fuga/);
  });
});

describe('checklist com os novos detectores', () => {
  it('avisa do mate do corredor', () => {
    const items = buildChecklist('6k1/5ppp/8/8/8/8/5PPP/R5K1 b - - 0 1', null);
    expect(items[0].answer.join(' ')).toContain('mate do corredor');
  });
  it('aponta peça sobrecarregada', () => {
    const items = buildChecklist('7k/3q4/2n1n3/1B6/8/8/8/4R1K1 b - - 0 1', null);
    expect(items[2].answer.join(' ')).toContain('Sobrecarga: a dama de d7 é o único defensor do cavalo de c6 e do cavalo de e6.');
  });
});

describe('texto do desvio sem repetição', () => {
  it('"fica sem defesa" aparece uma vez só', () => {
    const g = parsePgn(ACCEPTANCE_PGN);
    const kf6 = g.moves[75];
    const store: Record<string, PositionAnalysis> = {
      [positionKey(kf6.fenBefore)]: an(kf6.fenBefore, { type: 'cp', value: -431 }, ['g5b5', 'f4f3']),
      [positionKey(kf6.fenAfter)]: an(kf6.fenAfter, { type: 'cp', value: 540 }, ['c4c6', 'f6e7', 'f4g5']),
    };
    const e = explainMistake(reviewMoves(g.startFen, g.moves, (f) => store[positionKey(f)] ?? an(f, { type: 'cp', value: 0 }, ['a1a1']))[75]!, g.moves);
    expect(e.why.match(/fica sem defesa/g)).toHaveLength(1);
    expect(e.why).toBe(
      '39. Tc6+ — Desvio: o lance obriga o rei de f6 a sair, e a torre de g5 fica sem defesa. Sequência: 39. Tc6+ Re7 40. Rxg5 — você perde sua torre (5 pontos de material).',
    );
  });
});
