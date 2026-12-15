import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { useGame } from '../store/gameStore';
import { identifyOpening, type OpeningDb, type OpeningState } from './lookup';

interface DbState {
  db: OpeningDb | null;
  failed: boolean;
}
export const useOpeningDb = create<DbState>(() => ({ db: null, failed: false }));

let loading: Promise<void> | null = null;
/** Carrega a base sob demanda (arquivo separado, fora do bundle principal). */
export function loadOpeningDb() {
  if (!loading)
    loading = import('./openings.json')
      .then((m) => useOpeningDb.setState({ db: m.default as unknown as OpeningDb }))
      .catch(() => useOpeningDb.setState({ failed: true }));
  return loading;
}

const EMPTY: OpeningState = { current: null, white: null, black: null, inBook: false, leftBookPly: null, bookPlies: new Set() };

/** Abertura da partida até o lance exibido. */
export function useOpening(): OpeningState {
  const db = useOpeningDb((s) => s.db);
  const startFen = useGame((s) => s.startFen);
  const moves = useGame((s) => s.moves);
  const cursor = useGame((s) => s.cursor);
  useEffect(() => {
    void loadOpeningDb();
  }, []);
  return useMemo(() => (db ? identifyOpening(db, startFen, moves, cursor) : EMPTY), [db, startFen, moves, cursor]);
}

/** Lances de livro da partida inteira (para a classificação). */
export function useBookPlies(): Set<number> {
  const db = useOpeningDb((s) => s.db);
  const startFen = useGame((s) => s.startFen);
  const moves = useGame((s) => s.moves);
  return useMemo(() => (db ? identifyOpening(db, startFen, moves).bookPlies : new Set<number>()), [db, startFen, moves]);
}
