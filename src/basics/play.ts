import { Chess, type Move } from 'chess.js';
import type { Accept } from './lessons';

/** Tabuleiro das lições: aceita posições sem reis (exercícios só com uma peça). */
export function lessonChess(fen: string): Chess {
  return new Chess(fen, { skipValidation: true });
}

/** Tenta o lance; promoção vira dama. Devolve null se for ilegal. */
export function tryMove(fen: string, from: string, to: string): { chess: Chess; move: Move } | null {
  const chess = lessonChess(fen);
  try {
    const move = chess.move({ from, to, promotion: 'q' });
    return { chess, move };
  } catch {
    return null;
  }
}

/** Nos exercícios de estrelas e captura o adversário não joga: a vez volta para o aluno. */
export function keepTurn(fen: string, color: string): string {
  const p = fen.split(' ');
  p[1] = color;
  p[3] = '-';
  return p.join(' ');
}

/** Casas com peças do adversário de quem joga. */
export function enemySquares(fen: string): string[] {
  const c = lessonChess(fen);
  const me = c.turn();
  return c
    .board()
    .flat()
    .filter((p) => p && p.color !== me)
    .map((p) => p!.square);
}

/** O lance cumpre a tarefa? */
export function accepted(accept: Accept, move: Move, after: Chess): boolean {
  if (accept === 'qualquer') return true;
  if (accept === 'mate') return after.isCheckmate();
  if (accept === 'xeque') return after.inCheck();
  if (accept === 'promover') return !!move.promotion;
  return accept.includes(move.from + move.to);
}

/**
 * Menor número de lances para recolher todos os alvos (estrelas ou peças a capturar),
 * com o adversário parado. Busca em largura: os exercícios têm uma peça e poucos alvos.
 */
export function minMoves(fen: string, targets: string[], limit = 12): number | null {
  const color = fen.split(' ')[1];
  const key = (f: string, left: string[]) => `${f.split(' ')[0]}|${left.join(',')}`;
  let frontier: { fen: string; left: string[] }[] = [{ fen, left: [...targets].sort() }];
  const seen = new Set([key(fen, frontier[0].left)]);
  for (let depth = 1; depth <= limit; depth++) {
    const next: typeof frontier = [];
    for (const s of frontier) {
      const c = lessonChess(s.fen);
      for (const m of c.moves({ verbose: true })) {
        const after = tryMove(s.fen, m.from, m.to);
        if (!after) continue;
        const left = s.left.filter((t) => t !== m.to);
        if (!left.length) return depth;
        const f = keepTurn(after.chess.fen(), color);
        const k = key(f, left);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push({ fen: f, left });
      }
    }
    frontier = next;
  }
  return null;
}
