import { useMemo } from 'react';
import { useGame } from '../store/gameStore';
import { useAnalysis } from '../store/analysisStore';
import { positionKey } from '../engine/pv';
import { reviewMoves, winSeries, type AnalysisLookup } from './review';
import { gameAccuracy } from './accuracy';
import { findMaterialLosses } from './materialEvents';
import { useBookPlies } from '../openings/useOpening';

/** Revisão derivada da partida atual + resultados do motor. Recalcula quando chegam novas análises. */
export function useReview() {
  const startFen = useGame((s) => s.startFen);
  const moves = useGame((s) => s.moves);
  const results = useAnalysis((s) => s.results);
  const bookPlies = useBookPlies();

  const materialLosses = useMemo(() => findMaterialLosses(startFen, moves), [startFen, moves]);

  const derived = useMemo(() => {
    const lookup: AnalysisLookup = (fen) => results[positionKey(fen)] ?? null;
    const reviews = reviewMoves(startFen, moves, lookup, (_f, i) => bookPlies.has(i));
    const series = winSeries(startFen, moves, lookup);
    const complete = series.every((w) => w !== null);
    const accuracy = complete
      ? gameAccuracy(series as number[], moves[0]?.color ?? 'w')
      : { w: null, b: null, perMove: [] as number[] };
    return { reviews, series, accuracy, complete };
  }, [startFen, moves, results, bookPlies]);
  return { ...derived, materialLosses };
}
