import { describe, expect, it } from 'vitest';
import { cpToWinPercent, formatScore, scoreToWinPercent } from './winChance';
import { describeScore } from './describe';

describe('cpToWinPercent (fórmula do Lichess)', () => {
  it('0 cp = 50%', () => expect(cpToWinPercent(0)).toBe(50));
  it('é simétrica', () => expect(cpToWinPercent(-300) + cpToWinPercent(300)).toBeCloseTo(100, 10));
  it('bate com valores de referência', () => {
    // 50 + 50 * (2 / (1 + e^(-0.00368208 * cp)) - 1)
    expect(cpToWinPercent(100)).toBeCloseTo(59.1, 1);
    expect(cpToWinPercent(300)).toBeCloseTo(75.15, 1);
    expect(cpToWinPercent(-500)).toBeCloseTo(13.7, 1);
  });
  it('limita em ±1000 cp', () => expect(cpToWinPercent(5000)).toBe(cpToWinPercent(1000)));
});

describe('scoreToWinPercent', () => {
  it('mate vira 100% ou 0%', () => {
    expect(scoreToWinPercent({ type: 'mate', value: 3 })).toBe(100);
    expect(scoreToWinPercent({ type: 'mate', value: -1 })).toBe(0);
  });
});

describe('formatScore / describeScore', () => {
  it('formata em estilo brasileiro', () => {
    expect(formatScore({ type: 'cp', value: 123 })).toBe('+1,2');
    expect(formatScore({ type: 'cp', value: -45 })).toBe('−0,5');
    expect(formatScore({ type: 'cp', value: 3 })).toBe('0,0');
    expect(formatScore({ type: 'mate', value: 2 })).toBe('M2');
    expect(formatScore({ type: 'mate', value: -4 })).toBe('−M4');
  });
  it('descreve em palavras', () => {
    expect(describeScore({ type: 'cp', value: 10 })).toBe('Posição equilibrada');
    expect(describeScore({ type: 'cp', value: -900 })).toBe('Vantagem decisiva das pretas');
    expect(describeScore({ type: 'mate', value: 1 })).toBe('As brancas dão mate em 1 lance');
  });
});
