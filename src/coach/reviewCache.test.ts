import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { reviewMoves } from './review';
import { positionFacts } from './positionFacts';
import { movesFromSans, START_FEN } from '../lib/game';
import type { PositionAnalysis } from '../engine/types';

const evaluation = (fen: string, value: number): PositionAnalysis => {
  const m = new Chess(fen).moves({ verbose: true })[0];
  return { fen, depth: 14, done: true, lines: [{ multipv: 1, depth: 14, score: { type: 'cp', value }, pv: [m.from + m.to] }] };
};

describe('reaproveitamento da revisão', () => {
  it('recalcula só o lance cuja análise mudou, com o mesmo resultado de um cálculo novo', () => {
    const sans = ['e4', 'e5', 'Nf3', 'Qg5', 'Nxg5', 'Nc6'];
    const moves = movesFromSans(START_FEN, sans)!;
    const map = new Map([START_FEN, ...moves.map((m) => m.fenAfter)].map((f) => [f, evaluation(f, 20)]));
    const lookup = (f: string) => map.get(f) ?? null;
    const a = reviewMoves(START_FEN, moves, lookup);
    expect(reviewMoves(START_FEN, moves, lookup).every((r, i) => r === a[i])).toBe(true);

    // A posição depois de 2...Dg5 passa a ser perdedora para as pretas
    map.set(moves[3].fenAfter, evaluation(moves[3].fenAfter, 900));
    const b = reviewMoves(START_FEN, moves, lookup);
    expect(b.map((r, i) => r === a[i])).toEqual([true, true, true, false, false, false]);
    expect(b[3]!.cls).toBe('capivarada');
    // Lances recriados não têm nada guardado: o resultado precisa ser idêntico
    expect(reviewMoves(START_FEN, movesFromSans(START_FEN, sans)!, lookup)).toEqual(b);
  });

  it('a marca de lance de livro não se confunde entre revisões', () => {
    const moves = movesFromSans(START_FEN, ['e4'])!;
    const lookup = (f: string) => evaluation(f, 20);
    expect(reviewMoves(START_FEN, moves, lookup, () => true)[0]!.cls).toBe('livro');
    expect(reviewMoves(START_FEN, moves, lookup)[0]!.cls).not.toBe('livro');
  });

  it('fatos da posição coincidem com o chess.js', () => {
    for (const fen of [
      START_FEN,
      'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3', // mate
      '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', // afogado
      '8/8/4k3/8/8/3K4/8/8 w - - 0 1', // material insuficiente
      'rnbqk1nr/pppp1ppp/8/4p3/1b1P4/8/PPP1PPPP/RNBQKBNR w KQkq - 1 3', // xeque
    ]) {
      const c = new Chess(fen);
      const f = positionFacts(fen);
      expect([f.gameOver, f.checkmate, f.inCheck, f.draw, f.legalMoves]).toEqual([c.isGameOver(), c.isCheckmate(), c.inCheck(), c.isDraw(), c.moves().length]);
    }
  });
});
