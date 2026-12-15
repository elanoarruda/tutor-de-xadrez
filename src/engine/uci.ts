import type { EngineLine, Score } from './types';

/**
 * Interpreta uma linha "info ..." do Stockfish.
 * Retorna null para linhas sem pv/score ou com limites (lowerbound/upperbound).
 * `whiteToMove` converte o score (que vem do ponto de vista de quem joga) para o das brancas.
 */
export function parseInfoLine(line: string, whiteToMove: boolean): EngineLine | null {
  if (!line.startsWith('info ')) return null;
  const t = line.split(/\s+/);
  let depth = -1;
  let multipv = 1;
  let score: Score | null = null;
  let pv: string[] = [];
  for (let i = 1; i < t.length; i++) {
    switch (t[i]) {
      case 'depth':
        depth = Number(t[++i]);
        break;
      case 'multipv':
        multipv = Number(t[++i]);
        break;
      case 'score': {
        const kind = t[++i];
        const value = Number(t[++i]);
        if (t[i + 1] === 'lowerbound' || t[i + 1] === 'upperbound') return null;
        if (kind === 'cp' || kind === 'mate') score = { type: kind, value };
        break;
      }
      case 'pv':
        pv = t.slice(i + 1);
        i = t.length;
        break;
      // ignoramos currmove/currmovenumber etc.; se aparecerem, não há pv
      case 'currmove':
        return null;
    }
  }
  const raw = score as Score | null;
  if (depth < 0 || !raw || pv.length === 0) return null;
  const white: Score = whiteToMove ? raw : { type: raw.type, value: -raw.value };
  return { multipv, depth, score: white, pv };
}

/** Extrai o lance de "bestmove e2e4 ponder e7e5" (null para "(none)"). */
export function parseBestMove(line: string): string | null | undefined {
  if (!line.startsWith('bestmove')) return undefined;
  const mv = line.split(/\s+/)[1];
  return !mv || mv === '(none)' ? null : mv;
}
