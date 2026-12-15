import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { reanalyzeGame } from './reanalysis';
import { _resetDbForTests, getGame, listExercises, saveGame, updateGame, type SavedGame } from './persistence';
import { RULES_VERSION } from '../coach/classify';
import type { AnalyzeOptions, PositionAnalysis } from '../engine/types';

// Mate do Louco: as brancas permitem o mate com 2.g4
const g: SavedGame = {
  id: 'louco', createdAt: 5, updatedAt: 5, mode: 'pgn', startFen: new Chess().fen(),
  sans: ['f3', 'e5', 'g4', 'Qh4#'], headers: {}, bot: null, resigned: null, result: '0-1',
  hintsUsed: 0, hintsByLevel: [0, 0, 0],
};

/** Motor falso: tudo igual, menos a posição em que as pretas dão mate. */
const engine = {
  analyze: async (fen: string, o: AnalyzeOptions): Promise<PositionAnalysis> => {
    const moves = new Chess(fen).moves({ verbose: true });
    const mate = moves.find((m) => m.san.endsWith('#'));
    const best = mate ?? moves.find((m) => m.san !== 'g4')!;
    const score = mate ? ({ type: 'mate', value: -1 } as const) : ({ type: 'cp', value: 0 } as const);
    return { fen, depth: o.depth, done: true, lines: [{ multipv: 1, depth: o.depth, score, pv: [best.from + best.to] }] };
  },
};

describe('reanálise de partida antiga', () => {
  beforeEach(async () => {
    await _resetDbForTests();
    indexedDB.deleteDatabase('tutor-de-xadrez');
  });

  it('grava os erros do lado certo, a régua e os exercícios', async () => {
    await saveGame({ ...g, orientation: 'white' });
    expect(await reanalyzeGame((await getGame('louco'))!, engine)).toBe(true);
    const saved = await getGame('louco');
    expect(saved).toMatchObject({ playerColor: 'w', rules: RULES_VERSION, updatedAt: 5 });
    expect(saved?.mistakes).toEqual([{ ply: 2, cls: 'capivarada', theme: 'mate-sofrido' }]);
    expect((await listExercises()).map((e) => [e.id, e.color])).toEqual([['louco:2', 'w']]);
  });

  it('de pretas, o erro do adversário não vira seu', async () => {
    await saveGame({ ...g, orientation: 'black' });
    await reanalyzeGame((await getGame('louco'))!, engine);
    expect(await getGame('louco')).toMatchObject({ playerColor: 'b', mistakes: [] });
    expect(await listExercises()).toEqual([]);
  });

  it('não grava se a partida mudou durante a análise', async () => {
    await saveGame(g);
    const before = (await getGame('louco'))!;
    await updateGame('louco', { sans: ['e4'] });
    await reanalyzeGame(before, engine);
    expect((await getGame('louco'))?.mistakes).toBeUndefined();
  });

  it('interrompida: não grava nada', async () => {
    await saveGame(g);
    expect(await reanalyzeGame(g, engine, undefined, () => true)).toBe(false);
    expect((await getGame('louco'))?.rules).toBeUndefined();
  });
});
