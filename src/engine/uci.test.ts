import { describe, expect, it } from 'vitest';
import { parseBestMove, parseInfoLine } from './uci';
import { formatPv, positionKey, pvToSan } from './pv';
import { START_FEN } from '../lib/game';

describe('parseInfoLine', () => {
  const line =
    'info depth 14 seldepth 20 multipv 2 score cp -35 nodes 123456 nps 400000 hashfull 50 time 300 pv e7e5 g1f3 b8c6';

  it('lê profundidade, multipv, score e pv', () => {
    const r = parseInfoLine(line, true);
    expect(r).toEqual({ depth: 14, multipv: 2, score: { type: 'cp', value: -35 }, pv: ['e7e5', 'g1f3', 'b8c6'] });
  });

  it('converte para o ponto de vista das brancas quando as pretas jogam', () => {
    expect(parseInfoLine(line, false)?.score).toEqual({ type: 'cp', value: 35 });
    const mate = parseInfoLine('info depth 10 score mate 2 pv d8h4', false);
    expect(mate?.score).toEqual({ type: 'mate', value: -2 });
  });

  it('ignora limites e linhas sem pv', () => {
    expect(parseInfoLine('info depth 10 score cp 20 lowerbound pv e2e4', true)).toBeNull();
    expect(parseInfoLine('info depth 10 currmove e2e4 currmovenumber 1', true)).toBeNull();
    expect(parseInfoLine('info string NNUE evaluation using nn.bin', true)).toBeNull();
    expect(parseInfoLine('info depth 0 score mate 0', true)).toBeNull();
  });
});

describe('parseBestMove', () => {
  it('lê o lance', () => {
    expect(parseBestMove('bestmove e2e4 ponder e7e5')).toBe('e2e4');
    expect(parseBestMove('bestmove (none)')).toBeNull();
    expect(parseBestMove('info depth 1')).toBeUndefined();
  });
});

describe('pvToSan / formatPv', () => {
  it('converte e numera a linha', () => {
    const sans = pvToSan(START_FEN, ['e2e4', 'e7e5', 'g1f3']);
    expect(sans).toEqual(['e4', 'e5', 'Nf3']);
    expect(formatPv(START_FEN, sans)).toBe('1. e4 e5 2. Nf3');
  });
  it('começa com "..." quando as pretas jogam', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    expect(formatPv(fen, pvToSan(fen, ['c7c5', 'g1f3']))).toBe('1... c5 2. Nf3');
  });
  it('para no primeiro lance inválido', () => {
    expect(pvToSan(START_FEN, ['e2e4', 'e2e4'])).toEqual(['e4']);
  });
  it('chave ignora contadores de lance', () => {
    expect(positionKey(START_FEN)).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -');
  });
});
