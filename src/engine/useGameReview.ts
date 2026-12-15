import { useEffect } from 'react';
import { StockfishEngine } from './engine';
import { positionKey } from './pv';
import { analyzeGame } from './analyzeGame';
import { useAnalysis } from '../store/analysisStore';
import type { PlyRecord } from '../lib/game';
import { useVisible } from '../lib/visibility';

let reviewEngine: StockfishEngine | null = null;
/** Motor separado (outro Worker) para não disputar com a análise ao vivo. */
function getReviewEngine() {
  if (!reviewEngine) reviewEngine = new StockfishEngine();
  return reviewEngine;
}

/** Garante uma avaliação (profundidade de revisão) para todas as posições da partida aberta. */
export function useGameReview(startFen: string, moves: PlyRecord[], enabled = true) {
  const visible = useVisible();
  useEffect(() => {
    if (!enabled || !visible) return;
    let engine: StockfishEngine;
    try {
      engine = getReviewEngine();
    } catch {
      return;
    }
    let cancelled = false;
    const store = useAnalysis.getState;
    void analyzeGame({
      engine,
      startFen,
      moves,
      lookup: (f) => store().results[positionKey(f)] ?? null,
      put: (a) => store().put(a),
      onProgress: (done, total) => store().setReview({ done, total }),
      cancelled: () => cancelled,
    });
    return () => {
      cancelled = true;
      engine.stop();
    };
  }, [startFen, moves, enabled, visible]);
}
