import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, botLevel, chooseBotMove } from './bot';
import { START_FEN } from '../lib/game';
import type { PositionAnalysis } from './types';

const analysis = (bestmove: string): PositionAnalysis => ({
  fen: START_FEN,
  depth: 5,
  done: true,
  bestmove,
  lines: [{ multipv: 1, depth: 5, score: { type: 'cp', value: 30 }, pv: ['e2e4'] }],
});

describe('níveis do computador', () => {
  it('8 níveis com força crescente', () => {
    expect(BOT_LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (let i = 1; i < BOT_LEVELS.length; i++) {
      expect(BOT_LEVELS[i].skill).toBeGreaterThanOrEqual(BOT_LEVELS[i - 1].skill);
      expect(BOT_LEVELS[i].depth).toBeGreaterThanOrEqual(BOT_LEVELS[i - 1].depth);
      expect(BOT_LEVELS[i].random).toBeLessThanOrEqual(BOT_LEVELS[i - 1].random);
    }
    expect(BOT_LEVELS[7].skill).toBe(20);
  });
  it('limita o nível entre 1 e 8', () => {
    expect(botLevel(0).level).toBe(1);
    expect(botLevel(99).level).toBe(8);
  });
});

describe('chooseBotMove', () => {
  it('usa o bestmove do motor (Skill Level) quando não sorteia lance aleatório', () => {
    expect(chooseBotMove(START_FEN, analysis('d2d4'), botLevel(8), () => 0.99)).toBe('d2d4');
  });
  it('níveis baixos às vezes jogam um lance qualquer (legal)', () => {
    const seq = [0.1, 0.0]; // 0.1 < 0.3 → aleatório; 0.0 → primeiro lance legal
    const mv = chooseBotMove(START_FEN, analysis('e2e4'), botLevel(1), () => seq.shift()!);
    expect(mv).not.toBe('e2e4');
    expect(mv).toMatch(/^[a-h][1-8][a-h][1-8]$/);
  });
  it('nível 8 nunca sorteia', () => {
    expect(chooseBotMove(START_FEN, analysis('g1f3'), botLevel(8), () => 0)).toBe('g1f3');
  });
  it('sem análise ou lance inválido, ainda joga algo legal', () => {
    expect(chooseBotMove(START_FEN, null, botLevel(5), () => 0.5)).toMatch(/^[a-h][1-8]/);
    expect(chooseBotMove(START_FEN, analysis('e2e5'), botLevel(5), () => 0.5)).not.toBe('e2e5');
  });
  it('posição sem lances', () => {
    expect(chooseBotMove('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', null, botLevel(5))).toBeNull();
  });
});
