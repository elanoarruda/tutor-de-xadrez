import { create } from 'zustand';
import { useGame } from './gameStore';
import { useExercise } from './exerciseStore';
import { listExercises, listGames, needsReanalysis, syncGameExercises, updateGame, type SavedGame } from './persistence';
import { StockfishEngine } from '../engine/engine';
import { analyzeGame } from '../engine/analyzeGame';
import { positionKey } from '../engine/pv';
import type { PositionAnalysis } from '../engine/types';
import { movesFromSans } from '../lib/game';
import { reviewMoves, winSeries } from '../coach/review';
import { gameAccuracy } from '../coach/accuracy';
import { gameMistakes } from '../coach/patterns';
import { RULES_VERSION } from '../coach/classify';
import { gameExercises, savedPlayerColor } from '../coach/gameSummary';
import { identifyOpening } from '../openings/lookup';
import { loadOpeningDb, useOpeningDb } from '../openings/useOpening';

/** Reanalisa uma partida salva com a régua atual e grava erros, precisão e exercícios. False se foi interrompida. */
export async function reanalyzeGame(
  g: SavedGame,
  engine: Pick<StockfishEngine, 'analyze'>,
  onProgress?: (done: number, total: number) => void,
  cancelled: () => boolean = () => false,
): Promise<boolean> {
  const moves = movesFromSans(g.startFen, g.sans);
  if (!moves) return false;
  const results = new Map<string, PositionAnalysis>();
  const lookup = (f: string) => results.get(positionKey(f)) ?? null;
  const ok = await analyzeGame({ engine, startFen: g.startFen, moves, lookup, put: (a) => results.set(positionKey(a.fen), a), onProgress, cancelled });
  if (!ok) return false;

  const db = useOpeningDb.getState().db;
  const book = db ? identifyOpening(db, g.startFen, moves).bookPlies : new Set<number>();
  const reviews = reviewMoves(g.startFen, moves, lookup, (_f, i) => book.has(i));
  const series = winSeries(g.startFen, moves, lookup);
  if (series.some((w) => w === null)) return false;
  const { w, b } = gameAccuracy(series as number[], moves[0]?.color ?? 'w');
  const player = savedPlayerColor(g);
  const saved = await updateGame(
    g.id,
    { accuracy: { w, b }, playerColor: player, mistakes: gameMistakes(moves, reviews, player), rules: RULES_VERSION },
    // Se a partida mudou enquanto era analisada, não grava um resumo que já não vale
    (now) => now.sans.join(' ') === g.sans.join(' ') && savedPlayerColor(now) === player,
  );
  if (saved) await syncGameExercises(g.id, gameExercises(g, moves, reviews, player, db));
  return true;
}

interface ReanalysisState {
  /** Partidas que faltam reanalisar (null = ainda não contou). */
  pending: number | null;
  running: boolean;
  /** Partida atual (1-based) e total desta rodada. */
  current: number;
  total: number;
  /** Progresso dentro da partida atual (0–1). */
  fraction: number;
  failed: number;
  /** Muda a cada partida concluída, para as telas recarregarem os dados. */
  tick: number;
  refresh: () => Promise<void>;
  start: () => Promise<void>;
  cancel: () => void;
}

let runId = 0;
let engine: StockfishEngine | null = null;

/** A partida aberta fica de fora: a revisão dela já roda (e grava) sozinha. */
async function pendingGames(): Promise<SavedGame[]> {
  const openId = useGame.getState().gameId;
  return (await listGames()).filter((g) => g.id !== openId && needsReanalysis(g));
}

export const useReanalysis = create<ReanalysisState>((set, get) => ({
  pending: null,
  running: false,
  current: 0,
  total: 0,
  fraction: 0,
  failed: 0,
  tick: 0,

  refresh: async () => {
    try {
      const n = (await pendingGames()).length;
      set({ pending: n });
    } catch {
      set({ pending: 0 });
    }
  },

  start: async () => {
    if (get().running) return;
    const id = ++runId;
    const stopped = () => id !== runId;
    set({ running: true, current: 0, total: 0, fraction: 0, failed: 0 });
    let failed = 0;
    try {
      await loadOpeningDb();
      const games = await pendingGames();
      if (stopped()) return;
      set({ total: games.length });
      const eng = (engine = new StockfishEngine());
      for (const [i, g] of games.entries()) {
        if (stopped()) return;
        set({ current: i + 1, fraction: 0 });
        const ok = await reanalyzeGame(g, eng, (done, total) => !stopped() && set({ fraction: total ? done / total : 1 }), stopped).catch(() => false);
        if (stopped()) return;
        if (!ok) failed++;
        const all = await listExercises();
        useExercise.setState({ all });
        set((s) => ({ tick: s.tick + 1, failed }));
      }
    } catch {
      if (!stopped()) set({ failed: failed + 1 });
    } finally {
      if (!stopped()) {
        engine?.terminate();
        engine = null;
        set({ running: false });
        await get().refresh();
      }
    }
  },

  cancel: () => {
    runId++;
    engine?.terminate();
    engine = null;
    set({ running: false });
    void get().refresh();
  },
}));
