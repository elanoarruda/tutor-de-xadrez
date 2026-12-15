import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  _resetDbForTests,
  deleteGame,
  evolution,
  getGame,
  getPref,
  listGames,
  saveGame,
  setPref,
  updateGame,
  type SavedGame,
} from './persistence';
import { START_FEN, gameResult } from '../lib/game';

const game = (id: string, updatedAt: number, extra: Partial<SavedGame> = {}): SavedGame => ({
  id,
  createdAt: updatedAt,
  updatedAt,
  mode: 'computador',
  startFen: START_FEN,
  sans: Array(12).fill('e4'),
  headers: {},
  bot: { color: 'b', level: 3 },
  resigned: null,
  result: '*',
  hintsUsed: 0,
  hintsByLevel: [0, 0, 0],
  ...extra,
});

describe('persistência (IndexedDB)', () => {
  beforeEach(async () => {
    await _resetDbForTests();
    indexedDB.deleteDatabase('tutor-de-xadrez');
  });

  it('salva, lista (mais recente primeiro), atualiza e apaga partidas', async () => {
    await saveGame(game('a', 1));
    await saveGame(game('b', 2));
    expect((await listGames()).map((g) => g.id)).toEqual(['b', 'a']);
    await updateGame('a', { accuracy: { w: 80, b: 70 } });
    expect((await getGame('a'))?.accuracy).toEqual({ w: 80, b: 70 });
    await deleteGame('b');
    expect((await listGames()).map((g) => g.id)).toEqual(['a']);
  });

  it('guarda preferências', async () => {
    await setPref('theme', 'escuro');
    await setPref('computer', { color: 'b', level: 4 });
    expect(await getPref('theme')).toBe('escuro');
    expect(await getPref('computer')).toEqual({ color: 'b', level: 4 });
    expect(await getPref('training')).toBeUndefined();
  });
});

describe('evolução', () => {
  it('compara dicas e precisão das partidas recentes com as anteriores', () => {
    const gs = [
      ...Array.from({ length: 5 }, (_, i) => game(`r${i}`, 100 - i, { hintsUsed: 2, accuracy: { w: 80, b: 60 } })),
      ...Array.from({ length: 5 }, (_, i) => game(`o${i}`, 50 - i, { hintsUsed: 6, accuracy: { w: 60, b: 70 } })),
    ];
    const ev = evolution(gs);
    expect(ev.hintsRecent).toBe(2);
    expect(ev.hintsBefore).toBe(6);
    expect(ev.accuracyRecent).toBe(80); // jogador de brancas (computador = pretas)
    expect(ev.accuracyBefore).toBe(60);
  });
  it('ignora partidas muito curtas', () => {
    expect(evolution([game('x', 1, { sans: ['e4'] })]).games).toBe(0);
  });
});

describe('resultado da partida', () => {
  it('mate, desistência e em andamento', () => {
    expect(gameResult('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')).toBe('0-1');
    expect(gameResult(START_FEN, 'w')).toBe('0-1');
    expect(gameResult(START_FEN)).toBe('*');
    expect(gameResult('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toBe('1/2-1/2');
  });
});

import { listExercises, saveExercise, syncGameExercises } from './persistence';
import type { Exercise } from '../coach/exercises';

const ex = (id: string, gameId: string, extra: Partial<Exercise> = {}): Exercise => ({
  id,
  gameId,
  ply: 1,
  color: 'w',
  fen: START_FEN,
  context: '',
  played: 'a2a3',
  playedLabel: '1. a3',
  cls: 'erro',
  loss: 25,
  lines: [],
  accepted: ['e2e4'],
  bestText: 'e4',
  mistakeWhy: '',
  principle: '',
  createdAt: 0,
  box: 0,
  due: 0,
  attempts: 0,
  successes: 0,
  ...extra,
});

describe('exercícios no IndexedDB', () => {
  beforeEach(async () => {
    await _resetDbForTests();
    indexedDB.deleteDatabase('tutor-de-xadrez');
  });

  it('sincroniza sem perder o progresso e remove os não treinados que saíram', async () => {
    expect(await syncGameExercises('g1', [ex('g1:1', 'g1'), ex('g1:5', 'g1')])).toBe(2);
    await saveExercise(ex('g1:1', 'g1', { box: 3, attempts: 4 }));
    // nova sincronização: g1:5 deixou de valer, g1:9 é novo
    expect(await syncGameExercises('g1', [ex('g1:1', 'g1'), ex('g1:9', 'g1')])).toBe(1);
    const all = await listExercises();
    expect(all.map((e) => e.id).sort()).toEqual(['g1:1', 'g1:9']);
    expect(all.find((e) => e.id === 'g1:1')?.box).toBe(3);
  });

  it('apagar a partida apaga os exercícios dela', async () => {
    await saveGame(game('g1', 1));
    await syncGameExercises('g1', [ex('g1:1', 'g1')]);
    await syncGameExercises('g2', [ex('g2:1', 'g2')]);
    await deleteGame('g1');
    expect((await listExercises()).map((e) => e.id)).toEqual(['g2:1']);
  });
});

import { mergeGame, needsReanalysis } from './persistence';
import { RULES_VERSION } from '../coach/classify';
import { useGame } from './gameStore';
import { currentSavedGame } from './usePersistence';

describe('autosave não apaga o resumo da revisão', () => {
  beforeEach(async () => {
    await _resetDbForTests();
    indexedDB.deleteDatabase('tutor-de-xadrez');
  });

  it('mantém precisão e erros ao salvar a partida de novo', async () => {
    await saveGame(game('g1', 1));
    await updateGame('g1', { accuracy: { w: 80, b: 60 }, playerColor: 'w', mistakes: [{ ply: 3, cls: 'erro', theme: 'garfo' }] });
    await mergeGame(game('g1', 2, { hintsUsed: 4 }));
    const g = await getGame('g1');
    expect(g?.hintsUsed).toBe(4);
    expect(g?.accuracy).toEqual({ w: 80, b: 60 });
    expect(g?.mistakes).toEqual([{ ply: 3, cls: 'erro', theme: 'garfo' }]);
  });
});

describe('lado do jogador', () => {
  beforeEach(async () => {
    await _resetDbForTests();
    indexedDB.deleteDatabase('tutor-de-xadrez');
  });

  it('partida importada jogada de pretas reabre com as pretas embaixo', async () => {
    useGame.getState().importPgn('1. e4 e5 2. Nf3 Nc6');
    useGame.getState().flip();
    await mergeGame(currentSavedGame());
    const id = useGame.getState().gameId;
    useGame.getState().newGame('livre');
    useGame.setState({ orientation: 'white' });
    useGame.getState().loadSaved((await getGame(id))!);
    expect(useGame.getState().orientation).toBe('black');
  });

  it('partida antiga, sem orientação, usa a cor da última revisão', () => {
    const old = game('v', 1, { mode: 'pgn', bot: null, sans: ['e4', 'e5'], playerColor: 'b' });
    useGame.getState().loadSaved(old);
    expect(useGame.getState().orientation).toBe('black');
    useGame.getState().loadSaved({ ...old, playerColor: undefined });
    expect(useGame.getState().orientation).toBe('white');
  });

  it('reabrir ou girar não muda a data; jogar um lance muda', async () => {
    await mergeGame(game('d', 1));
    await mergeGame(game('d', 50, { orientation: 'black' }));
    expect(await getGame('d')).toMatchObject({ updatedAt: 1, orientation: 'black' });
    await mergeGame(game('d', 60, { sans: ['e4'] }));
    expect((await getGame('d'))?.updatedAt).toBe(60);
  });

  it('precisa reanalisar: sem análise ou com a régua antiga', () => {
    expect(needsReanalysis(game('a', 1))).toBe(true);
    expect(needsReanalysis(game('a', 1, { mistakes: [] }))).toBe(true);
    expect(needsReanalysis(game('a', 1, { mistakes: [], rules: RULES_VERSION }))).toBe(false);
  });
});
