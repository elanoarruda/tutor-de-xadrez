import { describe, expect, it } from 'vitest';
import { classifyMove, winLoss } from './classify';
import { gameAccuracy, moveAccuracy } from './accuracy';
import { sanPt, linePt } from '../lib/notation';

const base = { playedUci: 'e2e4', bestUci: 'd2d4' };

describe('classifyMove', () => {
  it('usa a queda de chance de vitória de quem jogou', () => {
    expect(winLoss(60, 40, 'w')).toBe(20);
    expect(winLoss(60, 40, 'b')).toBe(0);
    expect(winLoss(40, 60, 'b')).toBe(20);
  });

  // Limiares do Chess.com (perda de expected points): 0,02 · 0,05 · 0,10 · 0,20
  it.each([
    [50, 49, 'excelente'],
    [50, 47, 'bom'],
    [50, 45.5, 'bom'],
    [50, 45, 'imprecisao'],
    [50, 41, 'imprecisao'],
    [50, 40, 'erro'],
    [50, 31, 'erro'],
    [50, 30, 'capivarada'],
    [80, 15, 'capivarada'],
  ] as const)('brancas %d%% → %d%% = %s', (b, a, cls) => {
    expect(classifyMove({ ...base, winBefore: b, winAfter: a, color: 'w' })).toBe(cls);
  });

  it('funciona para as pretas (inverte o ponto de vista)', () => {
    expect(classifyMove({ ...base, winBefore: 50, winAfter: 85, color: 'b' })).toBe('capivarada');
    expect(classifyMove({ ...base, winBefore: 50, winAfter: 62, color: 'b' })).toBe('erro');
    expect(classifyMove({ ...base, winBefore: 50, winAfter: 20, color: 'b' })).toBe('excelente');
  });

  it('melhor lance, livro e lance único', () => {
    expect(classifyMove({ winBefore: 50, winAfter: 47, color: 'w', playedUci: 'd2d4', bestUci: 'd2d4' })).toBe('melhor');
    expect(classifyMove({ ...base, winBefore: 50, winAfter: 10, color: 'w', isBook: true })).toBe('livro');
    expect(classifyMove({ ...base, winBefore: 50, winAfter: 10, color: 'w', onlyMove: true })).toBe('melhor');
  });

  it('em posição já decidida, erros pequenos não viram capivarada', () => {
    // +15 → +8 para as brancas: ambos ~ganhos
    expect(classifyMove({ ...base, winBefore: 97.5, winAfter: 94.9, color: 'w' })).toBe('bom');
  });
});

describe('precisão (estilo Lichess)', () => {
  it('lance sem perda = 100%', () => expect(moveAccuracy(50, 55)).toBe(100));
  it('perder 30 pontos de chance derruba a precisão', () => {
    expect(moveAccuracy(80, 50)).toBeLessThan(30);
    expect(moveAccuracy(50, 48)).toBeGreaterThan(90);
  });
  it('partida perfeita das brancas e com capivarada das pretas', () => {
    const wins = [50, 52, 52, 53, 90, 90, 91];
    const r = gameAccuracy(wins);
    expect(r.w!).toBeGreaterThan(95);
    expect(r.b!).toBeLessThan(r.w!);
    expect(r.perMove).toHaveLength(6);
  });
  it('sem lances = sem precisão', () => expect(gameAccuracy([50]).w).toBeNull());
});

describe('notação em português', () => {
  it('troca as letras das peças', () => {
    expect(sanPt('Nf3')).toBe('Cf3');
    expect(sanPt('Qxd4+')).toBe('Dxd4+');
    expect(sanPt('Rc6+')).toBe('Tc6+');
    expect(sanPt('Kf6')).toBe('Rf6');
    expect(sanPt('Bxa1')).toBe('Bxa1');
    expect(sanPt('e8=Q#')).toBe('e8=D#');
    expect(sanPt('O-O')).toBe('O-O');
    expect(linePt('38... Kf6 39. Rc6+')).toBe('38... Rf6 39. Tc6+');
  });
});
