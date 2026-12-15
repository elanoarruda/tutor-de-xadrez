import { describe, expect, it } from 'vitest';
import db from './openings.json';
import { buildOpeningDrill, summarizeOpeningDrills } from './drills';
import type { OpeningDb } from './lookup';
import { parsePgn } from '../lib/game';
import { ACCEPTANCE_PGN } from '../test/fixtures';
import { attemptResult, gradeWithAnalysis, quickGrade } from '../coach/exercises';

const DB = db as unknown as OpeningDb;
const game = parsePgn(ACCEPTANCE_PGN);

describe('treino de abertura', () => {
  const drill = buildOpeningDrill(DB, 'g1', 'Teste', game.startFen, game.moves, 'b', 0)!;

  it('as pretas saíram da teoria em 3...Cf6: vira treino para as pretas', () => {
    expect(drill.kind).toBe('abertura');
    expect(drill.ply).toBe(5);
    expect(drill.fen).toBe(game.moves[5].fenBefore);
    expect(drill.opening).toBe('Defesa Philidor');
    expect(drill.line).toBe('1. e4 e5 2. Bc4 d6 3. Cf3');
    expect(drill.mistakeWhy).toContain('Aqui você saiu da teoria da Defesa Philidor com 3... Cf6.');
    expect(drill.accepted.length).toBeGreaterThan(0);
    expect(drill.accepted).not.toContain('g8f6');
  });

  it('para as brancas não há treino (não foram elas que saíram da teoria)', () => {
    expect(buildOpeningDrill(DB, 'g1', 'Teste', game.startFen, game.moves, 'w')).toBeNull();
  });

  it('lance da teoria é certo; lance bom fora da teoria conta como "com dica"', () => {
    expect(quickGrade(drill, drill.accepted[0])?.correct).toBe(true);
    const before = { fen: drill.fen, depth: 18, done: true, lines: [{ multipv: 1, depth: 18, score: { type: 'cp' as const, value: 20 }, pv: [drill.accepted[0]] }] };
    const after = { fen: 'x', depth: 18, done: true, lines: [{ multipv: 1, depth: 18, score: { type: 'cp' as const, value: 40 }, pv: ['e1g1'] }] };
    // um lance legal que não é teoria nem o lance da partida
    const offBook = ['h7h6', 'a7a6', 'g7g6'].find((u) => !drill.accepted.includes(u) && u !== drill.played)!;
    const g = gradeWithAnalysis(drill, offBook, after, undefined, before)!;
    expect(g.correct).toBe(true);
    expect(g.offBook).toBe(true);
    expect(attemptResult(g.correct, 0, g.offBook)).toBe('com-dica');
  });

  it('resumo: onde você sai da teoria', () => {
    const s = summarizeOpeningDrills([drill, { ...drill, id: 'g2:abertura', ply: 7, due: 10 ** 15 }], 1);
    expect(s).toEqual([{ opening: 'Defesa Philidor', drills: 2, due: 1, avgMove: 3.5 }]);
  });
});
