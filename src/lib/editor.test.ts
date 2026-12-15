import { describe, expect, it } from 'vitest';
import { EMPTY_FEN, fenToState, placePiece, possibleCastling, stateToFen, validatePosition } from './editor';
import { START_FEN } from './game';

describe('editor de posição', () => {
  it('ida e volta da posição inicial', () => {
    expect(stateToFen(fenToState(START_FEN))).toBe(START_FEN);
  });

  it('monta uma posição peça a peça', () => {
    let p = fenToState(EMPTY_FEN).placement;
    p = placePiece(p, 'e1', 'wK');
    p = placePiece(p, 'e8', 'bK');
    p = placePiece(p, 'a1', 'wR');
    expect(stateToFen({ placement: p, turn: 'w', castling: { K: true, Q: true, k: true, q: true } })).toBe('4k3/8/8/8/8/8/8/R3K3 w Q - 0 1');
  });

  it('clicar de novo com a mesma peça remove; outro rei move o rei', () => {
    let p = placePiece({}, 'd4', 'wN');
    expect(placePiece(p, 'd4', 'wN')).toEqual({});
    p = placePiece({ e1: 'wK' }, 'g1', 'wK');
    expect(p).toEqual({ g1: 'wK' });
    expect(placePiece({ d4: 'wN' }, 'd4', null)).toEqual({});
  });

  it('roque só quando rei e torre estão nas casas iniciais', () => {
    expect(possibleCastling({ e1: 'wK', h1: 'wR', e8: 'bK' })).toEqual({ K: true, Q: false, k: false, q: false });
  });

  it('validação em português', () => {
    expect(validatePosition(START_FEN)).toEqual([]);
    expect(validatePosition('8/8/8/8/8/8/8/4K3 w - - 0 1')).toEqual(['Falta o rei das pretas.']);
    expect(validatePosition('4k3/8/8/8/8/8/8/P3K3 w - - 0 1')[0]).toMatch(/Peão em a1/);
    // Rei preto em xeque com a vez das brancas
    expect(validatePosition('4k3/8/8/8/8/8/8/4RK2 w - - 0 1')[0]).toMatch(/rei das pretas está em xeque, mas a vez é das brancas/);
    expect(validatePosition('4k3/8/8/8/8/8/8/4RK2 b - - 0 1')).toEqual([]);
    // Já é mate / afogamento / material insuficiente
    expect(validatePosition('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1')[0]).toMatch(/xeque-mate/);
    expect(validatePosition('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')[0]).toMatch(/afogamento/);
    expect(validatePosition('4k3/8/8/8/8/8/8/4K3 w - - 0 1')[0]).toMatch(/Material insuficiente/);
  });

  it('posição válida montada é aceita pelo chess.js', () => {
    expect(validatePosition('8/8/8/3k4/8/8/8/R3K3 w Q - 0 1')).toEqual([]);
  });
});
