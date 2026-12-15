import { useGame } from '../store/gameStore';
import { useAnalysis } from '../store/analysisStore';
import { positionKey } from '../engine/pv';
import type { PositionAnalysis } from '../engine/types';
import type { PlyRecord } from '../lib/game';
import { reviewMoves, winSeries, type AnalysisLookup, type MoveReview } from './review';
import { gameAccuracy } from './accuracy';
import { findMaterialLosses, type MaterialLoss } from './materialEvents';
import { remember, sameItems } from '../lib/remember';
import { useBookPlies } from '../openings/useOpening';

interface Review {
  reviews: (MoveReview | null)[];
  series: (number | null)[];
  accuracy: { w: number | null; b: number | null; perMove: number[] };
  complete: boolean;
}

let previous: Review | null = null;
const computeReview = remember(
  (startFen: string, moves: PlyRecord[], results: Record<string, PositionAnalysis>, bookPlies: Set<number>): Review => {
    const lookup: AnalysisLookup = (fen) => results[positionKey(fen)] ?? null;
    const reviews = reviewMoves(startFen, moves, lookup, (_f, i) => bookPlies.has(i));
    const series = winSeries(startFen, moves, lookup);
    // Nada mudou para esta partida (ex.: chegou a análise de outra posição): devolve o mesmo objeto
    if (previous && sameItems(previous.reviews, reviews) && sameItems(previous.series, series)) return previous;
    const complete = series.every((w) => w !== null);
    const accuracy = complete ? gameAccuracy(series as number[], moves[0]?.color ?? 'w') : { w: null, b: null, perMove: [] as number[] };
    return (previous = { reviews, series, accuracy, complete });
  },
);
const computeLosses: (startFen: string, moves: PlyRecord[]) => MaterialLoss[] = remember(findMaterialLosses);

/** Revisão derivada da partida atual + resultados do motor. Recalcula quando chegam novas análises. */
export function useReview() {
  const startFen = useGame((s) => s.startFen);
  const moves = useGame((s) => s.moves);
  const results = useAnalysis((s) => s.results);
  const bookPlies = useBookPlies();
  return { ...computeReview(startFen, moves, results, bookPlies), materialLosses: computeLosses(startFen, moves) };
}
