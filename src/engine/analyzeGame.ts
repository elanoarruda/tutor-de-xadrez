import type { StockfishEngine } from './engine';
import type { PositionAnalysis } from './types';
import { positionKey } from './pv';
import { REVIEW_DEPTH, REVIEW_MULTIPV, REVIEW_THREAT_DEPTH } from '../store/analysisStore';
import { nullMoveFen } from '../coach/threats';
import { positionFacts } from '../coach/positionFacts';
import { reviewMoves, type AnalysisLookup } from '../coach/review';
import { isMistake, isSerious } from '../coach/classify';
import type { PlyRecord } from '../lib/game';

/** Refinamento dos momentos críticos: mais profundidade e mais alternativas. */
const REFINE_DEPTH = 18;
const REFINE_MULTIPV = 8;

interface Options {
  engine: Pick<StockfishEngine, 'analyze'>;
  startFen: string;
  moves: PlyRecord[];
  lookup: AnalysisLookup;
  put: (a: PositionAnalysis) => void;
  onProgress?: (done: number, total: number) => void;
  cancelled?: () => boolean;
}

/**
 * Analisa todas as posições de uma partida, refina os momentos críticos e busca as ameaças antes
 * de cada lance ruim. Usada pela revisão da partida aberta e pela reanálise das antigas.
 * Retorna false se foi interrompida.
 */
export async function analyzeGame({ engine, startFen, moves, lookup, put, onProgress, cancelled = () => false }: Options): Promise<boolean> {
  const todo = new Map<string, string>();
  for (const f of [startFen, ...moves.map((m) => m.fenAfter)]) {
    const k = positionKey(f);
    if (!todo.has(k) && !positionFacts(f).gameOver) todo.set(k, f);
  }
  const fens = [...todo.values()];
  const depthOf = (f: string) => lookup(f)?.depth ?? 0;
  const report = () => onProgress?.(fens.filter((f) => depthOf(f) >= REVIEW_DEPTH).length, fens.length);
  const run = async (fen: string, depth: number, multiPv: number) => {
    if (cancelled()) return false;
    const r = await engine.analyze(fen, { depth, multiPv });
    if (cancelled() || !r) return false;
    put(r);
    return true;
  };

  report();
  for (const f of fens) {
    if (depthOf(f) >= REVIEW_DEPTH) continue;
    if (!(await run(f, REVIEW_DEPTH, REVIEW_MULTIPV))) return false;
    report();
  }
  // Posições antes de erros graves: mais fundo e com mais alternativas
  for (const r of reviewMoves(startFen, moves, lookup)) {
    if (!r || !isSerious(r.cls) || (r.before?.depth ?? 0) >= REFINE_DEPTH) continue;
    if (!(await run(r.move.fenBefore, REFINE_DEPTH, REFINE_MULTIPV))) return false;
  }
  // Ameaças antes de cada lance ruim: o jogador ignorou algo que já existia?
  for (const r of reviewMoves(startFen, moves, lookup)) {
    if (!r || !isMistake(r.cls)) continue;
    const nf = nullMoveFen(r.move.fenBefore);
    if (!nf || depthOf(nf) >= REVIEW_THREAT_DEPTH) continue;
    if (!(await run(nf, REVIEW_THREAT_DEPTH, 1))) return false;
  }
  return !cancelled();
}
