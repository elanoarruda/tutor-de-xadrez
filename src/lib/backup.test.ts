import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { _resetDbForTests, exportBackup, getGame, getPref, importBackup, listExercises, saveExercise, saveGame, setPref, type SavedGame } from '../store/persistence';
import type { Exercise } from '../coach/exercises';
import { START_FEN } from './game';

const game = (id: string, updatedAt: number, more: Partial<SavedGame> = {}): SavedGame => ({
  id, createdAt: 1, updatedAt, mode: 'computador', startFen: START_FEN, sans: ['e4'], headers: {}, bot: { color: 'b', level: 2 },
  resigned: null, result: '*', hintsUsed: 0, hintsByLevel: [0, 0, 0], ...more,
});
const ex = (id: string, attempts: number) => ({ id, gameId: 'a', fen: START_FEN, color: 'w', lines: [], accepted: ['e2e4'], due: 0, box: 1, attempts }) as unknown as Exercise;

async function wipe() {
  await _resetDbForTests();
  await new Promise((r) => (indexedDB.deleteDatabase('tutor-de-xadrez').onsuccess = r));
}

describe('backup', () => {
  beforeEach(wipe);

  it('salva e restaura tudo num aparelho vazio', async () => {
    await saveGame(game('a', 5));
    await saveExercise(ex('a:0', 2));
    await setPref('puzzleRating', 950);
    await setPref('daily', { days: ['2026-12-14'] });
    const file = JSON.stringify(await exportBackup());
    await wipe();
    expect(await importBackup(file)).toEqual({ games: 1, exercises: 1, skipped: 0 });
    expect(await getGame('a')).toEqual(game('a', 5));
    expect(await getPref('puzzleRating')).toBe(950);
    expect((await getPref('daily'))?.days).toEqual(['2026-12-14']);
  });

  it('junta sem apagar: fica a partida mais recente e o exercício mais treinado', async () => {
    await saveGame(game('a', 5));
    await saveExercise(ex('a:0', 1));
    await setPref('endgames', { torre: { done: true, best: 9 } });
    await setPref('daily', { days: ['2026-12-13'] });
    const file = JSON.parse(JSON.stringify(await exportBackup()));
    file.prefs.endgames.torre.best = 12;
    file.prefs.daily.days = ['2026-12-12'];
    await saveGame(game('a', 9, { sans: ['d4'] }));
    await saveGame(game('b', 1));
    await saveExercise(ex('a:0', 4));
    expect(await importBackup(JSON.stringify(file))).toEqual({ games: 0, exercises: 0, skipped: 0 });
    expect((await getGame('a'))?.sans).toEqual(['d4']);
    expect(await getGame('b')).toBeDefined();
    expect((await listExercises())[0].attempts).toBe(4);
    expect((await getPref('endgames'))?.torre.best).toBe(9);
    expect((await getPref('daily'))?.days).toEqual(['2026-12-12', '2026-12-13']);
  });

  it('recusa outros arquivos e ignora itens danificados', async () => {
    await expect(importBackup('oi')).rejects.toThrow('não é um backup');
    await expect(importBackup('{"app":"outro"}')).rejects.toThrow('não é um backup');
    const b = { app: 'tutor-de-xadrez', format: 1, games: [game('a', 1), { id: 3 }], exercises: [{}], prefs: null };
    expect(await importBackup(JSON.stringify(b))).toEqual({ games: 1, exercises: 0, skipped: 2 });
    await expect(importBackup(JSON.stringify({ ...b, format: 2 }))).rejects.toThrow('versão mais nova');
  });
});
