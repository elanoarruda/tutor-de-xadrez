import type { Exercise } from '../coach/exercises';
import type { DailyPref } from '../daily/daily';
import type { SavedGame } from '../store/persistence';

/** Progresso que acompanha o backup (tema, som e voz são de cada aparelho e ficam de fora). */
export interface BackupPrefs {
  puzzleRating?: number;
  puzzleSolved?: string[];
  endgames?: Record<string, { done: boolean; best?: number }>;
  daily?: DailyPref;
  basics?: Record<string, { done: boolean }>;
}

export interface Backup {
  app: 'tutor-de-xadrez';
  format: 1;
  exportedAt: string;
  games: SavedGame[];
  exercises: Exercise[];
  prefs: BackupPrefs;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isStr = (x: unknown): x is string => typeof x === 'string';
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const strings = (x: unknown): x is string[] => Array.isArray(x) && x.every(isStr);

function validGame(g: unknown): g is SavedGame {
  return (
    isObj(g) &&
    isStr(g.id) &&
    isNum(g.createdAt) &&
    isNum(g.updatedAt) &&
    ['livre', 'pgn', 'computador'].includes(g.mode as string) &&
    isStr(g.startFen) &&
    strings(g.sans) &&
    isObj(g.headers) &&
    Object.values(g.headers).every(isStr) &&
    (g.bot === null || (isObj(g.bot) && (g.bot.color === 'w' || g.bot.color === 'b') && isNum(g.bot.level))) &&
    isStr(g.result) &&
    isNum(g.hintsUsed) &&
    Array.isArray(g.hintsByLevel)
  );
}

function validExercise(e: unknown): e is Exercise {
  return (
    isObj(e) &&
    isStr(e.id) &&
    isStr(e.gameId) &&
    isStr(e.fen) &&
    (e.color === 'w' || e.color === 'b') &&
    Array.isArray(e.lines) &&
    strings(e.accepted) &&
    isNum(e.due) &&
    isNum(e.box) &&
    isNum(e.attempts)
  );
}

function cleanPrefs(p: unknown): BackupPrefs {
  if (!isObj(p)) return {};
  const out: BackupPrefs = {};
  if (isNum(p.puzzleRating)) out.puzzleRating = Math.max(400, Math.min(2500, p.puzzleRating));
  if (strings(p.puzzleSolved)) out.puzzleSolved = p.puzzleSolved;
  if (isObj(p.endgames)) {
    out.endgames = {};
    for (const [id, v] of Object.entries(p.endgames))
      if (isObj(v) && typeof v.done === 'boolean') out.endgames[id] = { done: v.done, ...(isNum(v.best) ? { best: v.best } : {}) };
  }
  if (isObj(p.basics)) {
    out.basics = {};
    for (const [id, v] of Object.entries(p.basics)) if (isObj(v) && typeof v.done === 'boolean') out.basics[id] = { done: v.done };
  }
  if (isObj(p.daily) && strings(p.daily.days)) out.daily = { days: p.daily.days.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) };
  return out;
}

/** Lê um arquivo de backup. Lança erro com mensagem em português; itens danificados são contados e ignorados. */
export function parseBackup(text: string): Backup & { skipped: number } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Este arquivo não é um backup do Tutor de Xadrez.');
  }
  if (!isObj(data) || data.app !== 'tutor-de-xadrez' || !Array.isArray(data.games) || !Array.isArray(data.exercises))
    throw new Error('Este arquivo não é um backup do Tutor de Xadrez.');
  if (data.format !== 1) throw new Error('Este backup é de uma versão mais nova. Atualize o app e tente de novo.');
  const games = data.games.filter(validGame);
  const exercises = data.exercises.filter(validExercise);
  return {
    app: 'tutor-de-xadrez',
    format: 1,
    exportedAt: isStr(data.exportedAt) ? data.exportedAt : '',
    games,
    exercises,
    prefs: cleanPrefs(data.prefs),
    skipped: data.games.length + data.exercises.length - games.length - exercises.length,
  };
}

/** Na dúvida entre duas versões, fica a mais recente da partida e a mais treinada do exercício. */
export const newerGame = (a: SavedGame | undefined, b: SavedGame) => (a && a.updatedAt >= b.updatedAt ? a : b);
export const trainedMore = (a: Exercise | undefined, b: Exercise) => (a && a.attempts >= b.attempts ? a : b);

/** Junta o progresso do aparelho com o do backup, sem perder nada dos dois. */
export function mergePrefs(local: BackupPrefs, other: BackupPrefs): BackupPrefs {
  const solved = (p: BackupPrefs) => p.puzzleSolved?.length ?? 0;
  const endgames = { ...other.endgames };
  for (const [id, v] of Object.entries(local.endgames ?? {})) {
    const o = endgames[id];
    const best = [v.best, o?.best].filter((x): x is number => x !== undefined);
    endgames[id] = { done: v.done || !!o?.done, ...(best.length ? { best: Math.min(...best) } : {}) };
  }
  return {
    // O rating vem de quem resolveu mais puzzles
    puzzleRating: (solved(other) > solved(local) ? other.puzzleRating : local.puzzleRating) ?? other.puzzleRating,
    puzzleSolved: [...new Set([...(other.puzzleSolved ?? []), ...(local.puzzleSolved ?? [])])].slice(-1000),
    endgames,
    basics: Object.fromEntries(
      [...new Set([...Object.keys(other.basics ?? {}), ...Object.keys(local.basics ?? {})])].map((id) => [id, { done: !!(local.basics?.[id]?.done || other.basics?.[id]?.done) }]),
    ),
    daily: { ...local.daily, days: [...new Set([...(local.daily?.days ?? []), ...(other.daily?.days ?? [])])].sort() },
  };
}
