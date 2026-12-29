import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Mode } from './gameStore';
import type { Exercise } from '../coach/exercises';
import type { MistakeMark } from '../coach/patterns';
import { RULES_VERSION } from '../coach/classify';
import type { GameClock } from './clockStore';
import type { DailyPref } from '../daily/daily';
import { mergePrefs, newerGame, parseBackup, trainedMore, type Backup, type BackupPrefs } from '../lib/backup';

/** Partida salva (lances em SAN, reconstruídos com chess.js ao abrir). */
export interface SavedGame {
  id: string;
  createdAt: number;
  updatedAt: number;
  mode: Mode;
  startFen: string;
  sans: string[];
  headers: Record<string, string>;
  bot: { color: 'w' | 'b'; level: number } | null;
  resigned: 'w' | 'b' | null;
  result: string;
  hintsUsed: number;
  hintsByLevel: [number, number, number];
  /** Precisão de cada lado, quando a revisão terminou. */
  accuracy?: { w: number | null; b: number | null };
  /** Lado do jogador e os erros dele (com tema), quando a revisão terminou. */
  playerColor?: 'w' | 'b';
  mistakes?: MistakeMark[];
  /** Régua de classificação usada em `mistakes` (RULES_VERSION). */
  rules?: number;
  /** Lado de baixo do tabuleiro (partidas antigas não têm). */
  orientation?: 'white' | 'black';
  /** Relógio, nas partidas com tempo. */
  clock?: GameClock | null;
}

/** A partida não tem análise com a régua atual. */
export function needsReanalysis(g: Pick<SavedGame, 'sans' | 'mistakes' | 'rules'>): boolean {
  return g.sans.length >= 2 && (g.mistakes === undefined || g.rules !== RULES_VERSION);
}

export interface Prefs {
  theme: 'claro' | 'escuro';
  training: boolean;
  computer: { color: 'w' | 'b' | 'aleatoria'; level: number; minutes?: number };
  lastGameId: string;
  /** Rating de puzzle do jogador e puzzles já resolvidos (ids). */
  puzzleRating: number;
  puzzleSolved: string[];
  /** Progresso nas lições de final: concluída e menor número de lances. */
  endgames: Record<string, { done: boolean; best?: number }>;
  /** Revisão falada: velocidade, voz escolhida e "falar ao navegar". */
  speech: { rate: number; voiceURI: string; autoSpeak: boolean };
  /** Treino do dia: dias concluídos. */
  daily: DailyPref;
  /** Lições do básico concluídas. */
  basics: Record<string, { done: boolean }>;
  /** "Ler livro": casas corrigidas pela pessoa, para reconhecer melhor o estilo dos livros dela. */
  bookVision: import('../book/vision').Template[];
}

interface TutorDB extends DBSchema {
  games: { key: string; value: SavedGame; indexes: { updatedAt: number } };
  prefs: { key: string; value: unknown };
  exercises: { key: string; value: Exercise; indexes: { gameId: string; due: number } };
}

const DB_NAME = 'tutor-de-xadrez';
let dbPromise: Promise<IDBPDatabase<TutorDB>> | null = null;

function db() {
  if (!dbPromise)
    dbPromise = openDB<TutorDB>(DB_NAME, 2, {
      upgrade(d, oldVersion) {
        if (oldVersion < 1) {
          const games = d.createObjectStore('games', { keyPath: 'id' });
          games.createIndex('updatedAt', 'updatedAt');
          d.createObjectStore('prefs');
        }
        if (oldVersion < 2) {
          // v2: exercícios "Meus erros"
          const ex = d.createObjectStore('exercises', { keyPath: 'id' });
          ex.createIndex('gameId', 'gameId');
          ex.createIndex('due', 'due');
        }
      },
    });
  return dbPromise;
}

/** Só para testes: fecha e esquece a conexão. */
export async function _resetDbForTests() {
  if (dbPromise) (await dbPromise).close();
  dbPromise = null;
}

export async function saveGame(g: SavedGame): Promise<void> {
  await (await db()).put('games', g);
}

export async function getGame(id: string): Promise<SavedGame | undefined> {
  return (await db()).get('games', id);
}

/** Partidas da mais recente para a mais antiga. */
export async function listGames(): Promise<SavedGame[]> {
  const all = await (await db()).getAllFromIndex('games', 'updatedAt');
  return all.reverse();
}

export async function deleteGame(id: string): Promise<void> {
  const d = await db();
  await d.delete('games', id);
  // Exercícios da partida apagada também saem
  for (const key of await d.getAllKeysFromIndex('exercises', 'gameId', id)) await d.delete('exercises', key);
}

/**
 * Atualiza os exercícios de uma partida: adiciona os novos, mantém o progresso dos que já existem
 * e remove os que deixaram de valer (ex.: o jogador girou o tabuleiro) — desde que ainda não tenham sido treinados.
 */
export async function syncGameExercises(gameId: string, fresh: Exercise[]): Promise<number> {
  const d = await db();
  const tx = d.transaction('exercises', 'readwrite');
  const existing = await tx.store.index('gameId').getAll(gameId);
  const ids = new Set(fresh.map((e) => e.id));
  let added = 0;
  for (const old of existing) if (!ids.has(old.id) && old.attempts === 0) await tx.store.delete(old.id);
  for (const e of fresh) {
    const old = existing.find((x) => x.id === e.id);
    if (!old) {
      await tx.store.put(e);
      added++;
    } else if (old.attempts === 0 || old.color !== e.color) {
      // Ainda não treinado (ou era do outro lado): atualiza com a análise mais recente (ex.: refinamento mais profundo)
      await tx.store.put({ ...e, createdAt: old.createdAt, due: old.due });
    }
  }
  await tx.done;
  return added;
}

export async function listExercises(): Promise<Exercise[]> {
  return (await db()).getAll('exercises');
}

export async function saveExercise(e: Exercise): Promise<void> {
  await (await db()).put('exercises', e);
}

/** Altera campos de uma partida numa transação só. `when` decide, com o registro atual, se ainda vale gravar. */
export async function updateGame(id: string, patch: Partial<SavedGame>, when: (now: SavedGame) => boolean = () => true): Promise<boolean> {
  const tx = (await db()).transaction('games', 'readwrite');
  const g = await tx.store.get(id);
  const ok = !!g && when(g);
  if (ok) await tx.store.put({ ...g, ...patch });
  await tx.done;
  return ok;
}

/**
 * Salva a partida sem apagar o que a revisão gravou antes (precisão, lado do jogador, erros).
 * Só reabrir ou girar o tabuleiro não muda a data: a partida não vira "recente" por ter sido consultada.
 */
export async function mergeGame(g: SavedGame): Promise<void> {
  const tx = (await db()).transaction('games', 'readwrite');
  const old = await tx.store.get(g.id);
  const sameGame = !!old && old.result === g.result && old.sans.join(' ') === g.sans.join(' ');
  await tx.store.put({ ...old, ...g, updatedAt: sameGame ? old.updatedAt : g.updatedAt });
  await tx.done;
}

export async function getPref<K extends keyof Prefs>(key: K): Promise<Prefs[K] | undefined> {
  return (await (await db()).get('prefs', key)) as Prefs[K] | undefined;
}

export async function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]): Promise<void> {
  await (await db()).put('prefs', value, key);
}

const BACKUP_PREFS = ['puzzleRating', 'puzzleSolved', 'endgames', 'daily', 'basics'] as const;

async function readBackupPrefs(): Promise<BackupPrefs> {
  const values = await Promise.all(BACKUP_PREFS.map((k) => getPref(k)));
  return Object.fromEntries(BACKUP_PREFS.map((k, i) => [k, values[i]]).filter(([, v]) => v !== undefined));
}

/** Tudo o que não dá para refazer: partidas, exercícios e progresso. */
export async function exportBackup(): Promise<Backup> {
  const [games, exercises, prefs] = await Promise.all([listGames(), listExercises(), readBackupPrefs()]);
  return { app: 'tutor-de-xadrez', format: 1, exportedAt: new Date().toISOString(), games, exercises, prefs };
}

/** Junta um backup com o que já existe, sem apagar nada. Conta só o que entrou ou mudou. */
export async function importBackup(text: string): Promise<{ games: number; exercises: number; skipped: number }> {
  const b = parseBackup(text);
  const prefs = mergePrefs(await readBackupPrefs(), b.prefs);
  const tx = (await db()).transaction(['games', 'exercises', 'prefs'], 'readwrite');
  let games = 0;
  let exercises = 0;
  for (const g of b.games) {
    if (newerGame(await tx.objectStore('games').get(g.id), g) !== g) continue;
    await tx.objectStore('games').put(g);
    games++;
  }
  for (const e of b.exercises) {
    if (trainedMore(await tx.objectStore('exercises').get(e.id), e) !== e) continue;
    await tx.objectStore('exercises').put(e);
    exercises++;
  }
  for (const k of BACKUP_PREFS) if (prefs[k] !== undefined) await tx.objectStore('prefs').put(prefs[k], k);
  await tx.done;
  return { games, exercises, skipped: b.skipped };
}

export function newGameId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Evolução: média de dicas e precisão do jogador nas partidas recentes × anteriores. */
export function evolution(games: SavedGame[], window = 5) {
  const played = games.filter((g) => g.sans.length >= 10).sort((a, b) => b.createdAt - a.createdAt);
  const recent = played.slice(0, window);
  const before = played.slice(window, window * 2);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const hints = (gs: SavedGame[]) => avg(gs.map((g) => g.hintsUsed));
  const acc = (gs: SavedGame[]) =>
    avg(
      gs
        .map((g) => {
          const side = g.bot ? (g.bot.color === 'w' ? 'b' : 'w') : (g.playerColor ?? null);
          return side && g.accuracy ? g.accuracy[side] : null;
        })
        .filter((x): x is number => x !== null),
    );
  return {
    games: played.length,
    hintsRecent: hints(recent),
    hintsBefore: hints(before),
    accuracyRecent: acc(recent),
    accuracyBefore: acc(before),
  };
}
