import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, botLevel, chooseBotMove } from './bot';
import { START_FEN } from '../lib/game';
import type { PositionAnalysis } from './types';

/** Análise com as notas (do ponto de vista das brancas) de cada lance. */
const analysis = (fen: string, ...moves: [string, number][]): PositionAnalysis => ({
  fen,
  depth: 5,
  done: true,
  bestmove: moves[0][0],
  lines: moves.map(([uci, value], i) => ({ multipv: i + 1, depth: 5, score: { type: 'cp', value }, pv: [uci] })),
});

/** Sorteio repetível. */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const play = (n: number, level: number, fen: string, a: PositionAnalysis) => {
  const rng = seeded(7);
  return Array.from({ length: n }, () => chooseBotMove(fen, a, botLevel(level), rng));
};

describe('níveis do computador', () => {
  it('8 níveis que enxergam cada vez melhor', () => {
    expect(BOT_LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (let i = 1; i < BOT_LEVELS.length; i++) {
      expect(BOT_LEVELS[i].depth).toBeGreaterThanOrEqual(BOT_LEVELS[i - 1].depth);
      expect(BOT_LEVELS[i].noise).toBeLessThan(BOT_LEVELS[i - 1].noise);
      expect(BOT_LEVELS[i].slip).toBeLessThanOrEqual(BOT_LEVELS[i - 1].slip);
    }
    expect(BOT_LEVELS[7].noise).toBe(0);
  });
  it('limita o nível entre 1 e 8', () => {
    expect(botLevel(0).level).toBe(1);
    expect(botLevel(99).level).toBe(8);
  });
});

describe('chooseBotMove', () => {
  // Dama branca em d1 e torre preta defendida em d5: Dxd5 entrega a dama por uma torre
  const FEN = '4k3/8/4p3/3r4/8/8/4P3/3QK3 w - - 0 1';
  const gift = analysis(FEN, ['d1a4', 250], ['e1f2', 200], ['d1d5', -150]);

  it('nível 8 joga sempre o melhor do motor', () => {
    expect(new Set(play(50, 8, START_FEN, analysis(START_FEN, ['g1f3', 30], ['e2e4', 29])))).toEqual(new Set(['g1f3']));
  });
  it('níveis baixos variam os lances', () => {
    expect(new Set(play(50, 2, START_FEN, analysis(START_FEN, ['e2e4', 30], ['d2d4', 28], ['a2a3', 0]))).size).toBe(3);
  });
  it('do nível 3 em diante não entrega peça de graça', () => {
    for (const level of [3, 4, 5, 6, 7]) expect(play(300, level, FEN, gift)).not.toContain('d1d5');
  });
  it('no nível 1 o descuido acontece, mas é raro', () => {
    const n = play(1000, 1, FEN, gift).filter((m) => m === 'd1d5').length;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(80);
  });
  it('um sacrifício que o motor aprova continua valendo', () => {
    expect(play(50, 7, FEN, analysis(FEN, ['d1d5', 500], ['d1a4', -100]))).toEqual(Array(50).fill('d1d5'));
  });
  it('prefere dar mate', () => {
    const a = analysis(FEN, ['d1a4', 900], ['e1f2', 300]);
    a.lines[0].score = { type: 'mate', value: 1 };
    expect(new Set(play(100, 1, FEN, a))).toEqual(new Set(['d1a4']));
  });
  it('sem análise ou lance inválido, ainda joga algo legal', () => {
    expect(chooseBotMove(START_FEN, null, botLevel(5), () => 0.5)).toMatch(/^[a-h][1-8]/);
    expect(chooseBotMove(START_FEN, analysis(START_FEN, ['e2e5', 30]), botLevel(5), () => 0.5)).not.toBe('e2e5');
  });
  it('posição sem lances', () => {
    expect(chooseBotMove('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', null, botLevel(5))).toBeNull();
  });
});
