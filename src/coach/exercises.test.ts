import { describe, expect, it } from 'vitest';
import { parsePgn } from '../lib/game';
import { ACCEPTANCE_PGN } from '../test/fixtures';
import { reviewMoves } from './review';
import { positionKey } from '../engine/pv';
import type { EngineLine, PositionAnalysis } from '../engine/types';
import {
  attemptResult,
  BOX_INTERVALS,
  buildExercises,
  gradeWithAnalysis,
  quickGrade,
  schedule,
  sessionQueue,
  type Exercise,
} from './exercises';

const game = parsePgn(ACCEPTANCE_PGN);
const KF6 = 75;
const kf6 = game.moves[KF6];
const an = (fen: string, lines: Omit<EngineLine, 'depth' | 'multipv'>[]): PositionAnalysis => ({
  fen,
  depth: 18,
  done: true,
  lines: lines.map((l, i) => ({ ...l, depth: 18, multipv: i + 1 })),
});
// Valores reais do Stockfish 17.1 (profundidade 18)
const before = an(kf6.fenBefore, [
  { score: { type: 'cp', value: -431 }, pv: ['g5b5', 'f4f3'] },
  { score: { type: 'cp', value: -430 }, pv: ['g5d5', 'f4e4'] },
  { score: { type: 'cp', value: -420 }, pv: ['g5e5', 'c4c1'] },
  { score: { type: 'cp', value: -369 }, pv: ['g5g6', 'c4c5'] },
  { score: { type: 'cp', value: 493 }, pv: ['g7f6', 'c4c6', 'f6g7', 'f4g5'] },
  { score: { type: 'cp', value: 528 }, pv: ['g5c5', 'c4c5'] },
]);
const after = an(kf6.fenAfter, [{ score: { type: 'cp', value: 540 }, pv: ['c4c6', 'f6e7', 'f4g5'] }]);
const lookup = (fen: string) =>
  ({ [positionKey(kf6.fenBefore)]: before, [positionKey(kf6.fenAfter)]: after })[positionKey(fen)] ??
  an(fen, [{ score: { type: 'cp', value: 0 }, pv: ['a1a1'] }]);
const reviews = reviewMoves(game.startFen, game.moves, lookup);

function exerciseKf6(): Exercise {
  return buildExercises('jogo1', 'Teste', game.moves, reviews, 'b', 1000).find((e) => e.ply === KF6)!;
}

describe('coleta de exercícios', () => {
  it('cria o exercício de 38...Rf6 para as pretas', () => {
    const ex = exerciseKf6();
    expect(ex.id).toBe('jogo1:75');
    expect(ex.fen).toBe(kf6.fenBefore);
    expect(ex.playedLabel).toBe('38... Rf6');
    expect(ex.cls).toBe('capivarada');
    expect(ex.bestText).toBe('Tb5 (torre para b5)');
    expect(ex.mistakeWhy).toContain('a torre de g5 fica sem defesa');
    expect(ex.box).toBe(0);
    expect(ex.due).toBe(1000);
  });

  it('aceita o melhor lance e alternativas próximas (Tg6), nunca o erro nem 38...Tc5', () => {
    const ex = exerciseKf6();
    expect(ex.accepted).toEqual(['g5b5', 'g5d5', 'g5e5', 'g5g6']);
    expect(ex.accepted).not.toContain('g7f6');
    expect(ex.accepted).not.toContain('g5c5');
  });

  it('só coleta lances do jogador', () => {
    const forWhite = buildExercises('jogo1', 'Teste', game.moves, reviews, 'w');
    expect(forWhite.some((e) => e.ply === KF6)).toBe(false);
  });
});

describe('correção', () => {
  const ex = exerciseKf6();
  it('lance aceito: certo sem motor', () => {
    expect(quickGrade(ex, 'g5g6')).toMatchObject({ correct: true, exact: true });
  });
  it('repetir o erro: errado sem motor', () => {
    expect(quickGrade(ex, 'g7f6')).toMatchObject({ correct: false, sameMistake: true });
  });
  it('outro lance precisa do motor', () => {
    expect(quickGrade(ex, 'g7h6')).toBeNull();
  });
  it('lance avaliado bom é aceito; lance que perde a torre é erro e é explicado', () => {
    const fenAfterKh6 = '8/5p2/7k/p5rp/2R2K2/7P/P4P2/b7 w - - 2 39';
    const good = gradeWithAnalysis(ex, 'g7h6', an(fenAfterKh6, [{ score: { type: 'cp', value: -400 }, pv: ['c4c1'] }]));
    expect(good).toMatchObject({ correct: true, exact: false });
    const bad = gradeWithAnalysis(ex, 'g5c5', an('x', [{ score: { type: 'cp', value: 528 }, pv: ['c4c5'] }]))!;
    expect(bad.correct).toBe(false);
    expect(bad.loss).toBeGreaterThan(30);
    expect(bad.review?.move.san).toBe('Rc5');
  });
});

describe('repetição espaçada (Leitner)', () => {
  const ex = { ...exerciseKf6(), box: 1 };
  it('acertou de primeira: sobe de caixa', () => {
    const s = schedule(ex, 'acertou', 0);
    expect(s.box).toBe(2);
    expect(s.due).toBe(BOX_INTERVALS[2]);
    expect(s.successes).toBe(1);
  });
  it('com dica: mesma caixa, volta amanhã', () => {
    const s = schedule(ex, 'com-dica', 0);
    expect(s.box).toBe(1);
    expect(s.due).toBe(BOX_INTERVALS[1]);
  });
  it('errou: volta para a caixa 0 (repete em 10 minutos)', () => {
    const s = schedule(ex, 'errou', 0);
    expect(s.box).toBe(0);
    expect(s.due).toBe(BOX_INTERVALS[0]);
    expect(s.attempts).toBe(1);
  });
  it('não passa da última caixa', () => {
    expect(schedule({ ...ex, box: 5 }, 'acertou', 0).box).toBe(5);
  });
  it('resultado conforme o nível de dica', () => {
    expect(attemptResult(true, 0)).toBe('acertou');
    expect(attemptResult(true, 2)).toBe('com-dica');
    expect(attemptResult(true, 3)).toBe('errou');
    expect(attemptResult(false, 0)).toBe('errou');
  });
  it('fila: só vencidos, caixas menores primeiro, com limite', () => {
    const mk = (id: string, box: number, due: number) => ({ ...ex, id, box, due });
    const q = sessionQueue([mk('a', 2, 5), mk('b', 0, 9), mk('c', 0, 50), mk('d', 1, 1)], 10, 2);
    expect(q.map((e) => e.id)).toEqual(['b', 'd']);
  });
});
