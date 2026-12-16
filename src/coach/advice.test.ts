import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { adviceLine, materialRisk } from './advice';
import { buildHint } from './hints';
import { positionKey } from '../engine/pv';
import type { EngineLine, PositionAnalysis, Score } from '../engine/types';

const cp = (value: number): Score => ({ type: 'cp', value });
const mate = (value: number): Score => ({ type: 'mate', value });
const make = (fen: string, ls: [string, Score][]): PositionAnalysis => ({
  fen,
  depth: 18,
  done: true,
  lines: ls.map(([pv, score], i): EngineLine => ({ multipv: i + 1, depth: 18, score, pv: pv.split(' ') })),
});

// Posição real da medição: já ganhando por +8,9, o motor preferia entregar o cavalo em d5
const WON = 'br1k4/p1p1q3/6Q1/3p4/8/2N5/PPP1NPPP/2KR3R w - - 5 21';

describe('materialRisk', () => {
  it('conta a melhor resposta do adversário', () => {
    expect(materialRisk(WON, 'c3d5').net).toBe(-2); // ganha o peão, mas o cavalo de e2 fica sem defesa
    expect(materialRisk(WON, 'c3d5').square).toBe('e2');
    expect(materialRisk(WON, 'e2f4').net).toBe(0);
  });
  it('troca igual não é entrega', () => {
    expect(materialRisk('4k3/3p4/4n3/8/3N4/8/8/4K3 w - - 0 1', 'd4e6').net).toBe(0);
  });
});

describe('adviceLine', () => {
  it('com a partida ganha, prefere o lance que não entrega a peça', () => {
    expect(adviceLine(make(WON, [['c3d5', cp(895)], ['e2f4', cp(847)]]))!.pv[0]).toBe('e2f4');
  });
  it('mantém o sacrifício quando a alternativa vale bem menos', () => {
    expect(adviceLine(make(WON, [['c3d5', cp(400)], ['e2f4', cp(50)]]))!.pv[0]).toBe('c3d5');
  });
  it('mantém o sacrifício que leva a mate curto', () => {
    expect(adviceLine(make(WON, [['c3d5', mate(3)], ['e2f4', cp(900)]]))!.pv[0]).toBe('c3d5');
  });
  it('quem está melhor não repete posição; em posição igual pode repetir', () => {
    const c = new Chess(WON);
    c.move('Nf4');
    const seen = new Set([positionKey(c.fen())]);
    expect(adviceLine(make(WON, [['e2f4', cp(900)], ['e2d4', cp(800)]]), seen)!.pv[0]).toBe('e2d4');
    expect(adviceLine(make(WON, [['e2f4', cp(0)], ['e2d4', cp(-10)]]), seen)!.pv[0]).toBe('e2f4');
  });
});

describe('explicação de quem entrega peça', () => {
  it('avisa que a captura é possível e mostra a continuação', () => {
    const h = buildHint(WON, make(WON, [['c3d5 a8d5 d1d5', cp(400)]]).lines[0]);
    expect(h.solution.why).toContain('O adversário pode capturar o cavalo de e2');
  });
});
