import { Chess } from 'chess.js';

/** O que se sabe de uma posição só pelas regras, sem motor. Nunca muda para a mesma FEN. */
export interface PositionFacts {
  inCheck: boolean;
  checkmate: boolean;
  draw: boolean;
  gameOver: boolean;
  /** Quantos lances legais existem. */
  legalMoves: number;
  /** Mesma posição com a vez do outro lado (lance nulo), ou null se não for possível. */
  nullFen: string | null;
}

const MAX = 1000;
const cache = new Map<string, PositionFacts>();

/** Com memória: gerar lances legais é caro e a revisão pergunta pelas mesmas posições o tempo todo. */
export function positionFacts(fen: string): PositionFacts {
  const hit = cache.get(fen);
  if (hit) return hit;
  const c = new Chess(fen);
  const inCheck = c.inCheck();
  const legalMoves = c.moves().length;
  const checkmate = inCheck && legalMoves === 0;
  const draw = !checkmate && (legalMoves === 0 || c.isDraw());
  const facts = { inCheck, checkmate, draw, gameOver: checkmate || draw, legalMoves, nullFen: inCheck ? null : swapTurn(fen) };
  if (cache.size >= MAX) cache.delete(cache.keys().next().value!);
  cache.set(fen, facts);
  return facts;
}

function swapTurn(fen: string): string | null {
  const parts = fen.split(' ');
  if (parts.length < 4) return null;
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  const nf = parts.join(' ');
  try {
    new Chess(nf);
    return nf;
  } catch {
    return null;
  }
}
