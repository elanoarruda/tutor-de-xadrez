import { Chess } from 'chess.js';
import { attackersOf, kingSquare, parseBoard, type Board, type Color, type PType } from '../coach/attacks';

/** Peça no formato do react-chessboard: "wK", "bP"... */
export type PieceCode = `${'w' | 'b'}${'K' | 'Q' | 'R' | 'B' | 'N' | 'P'}`;
export type Placement = Record<string, PieceCode>;

export interface EditorState {
  placement: Placement;
  turn: Color;
  /** Direitos de roque desejados (K, Q, k, q). */
  castling: { K: boolean; Q: boolean; k: boolean; q: boolean };
}

export const EMPTY_FEN = '8/8/8/8/8/8/8/8 w - - 0 1';
const FILES = 'abcdefgh';

export function fenToState(fen: string): EditorState {
  const b = parseBoard(fen);
  const placement: Placement = {};
  for (const [s, p] of b) placement[s] = `${p.c}${p.t.toUpperCase()}` as PieceCode;
  const parts = fen.split(' ');
  const c = parts[2] ?? '-';
  return {
    placement,
    turn: (parts[1] as Color) ?? 'w',
    castling: { K: c.includes('K'), Q: c.includes('Q'), k: c.includes('k'), q: c.includes('q') },
  };
}

/** Roques possíveis pela posição das peças (rei e torre nas casas iniciais). */
export function possibleCastling(placement: Placement): EditorState['castling'] {
  return {
    K: placement.e1 === 'wK' && placement.h1 === 'wR',
    Q: placement.e1 === 'wK' && placement.a1 === 'wR',
    k: placement.e8 === 'bK' && placement.h8 === 'bR',
    q: placement.e8 === 'bK' && placement.a8 === 'bR',
  };
}

export function stateToFen(st: EditorState): string {
  const rows: string[] = [];
  for (let r = 8; r >= 1; r--) {
    let row = '';
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const p = st.placement[`${FILES[f]}${r}`];
      if (!p) {
        empty++;
        continue;
      }
      if (empty) row += empty;
      empty = 0;
      row += p[0] === 'w' ? p[1] : p[1].toLowerCase();
    }
    if (empty) row += empty;
    rows.push(row);
  }
  const ok = possibleCastling(st.placement);
  const castling = (['K', 'Q', 'k', 'q'] as const).filter((k) => st.castling[k] && ok[k]).join('') || '-';
  return `${rows.join('/')} ${st.turn} ${castling} - 0 1`;
}

const SIDE = { w: 'brancas', b: 'pretas' } as const;

/** Problemas da posição em português (lista vazia = pode começar). */
export function validatePosition(fen: string): string[] {
  const errors: string[] = [];
  const b: Board = parseBoard(fen);
  const count = (c: Color, t: PType) => [...b.values()].filter((p) => p.c === c && p.t === t).length;
  for (const c of ['w', 'b'] as const) {
    const k = count(c, 'k');
    if (k === 0) errors.push(`Falta o rei das ${SIDE[c]}.`);
    if (k > 1) errors.push(`As ${SIDE[c]} têm mais de um rei.`);
    if (count(c, 'p') > 8) errors.push(`As ${SIDE[c]} têm mais de 8 peões.`);
  }
  for (const [s, p] of b) if (p.t === 'p' && (s[1] === '1' || s[1] === '8')) errors.push(`Peão em ${s}: peões não ficam na 1ª nem na 8ª fileira.`);
  if (errors.length) return errors;

  const turn = fen.split(' ')[1] as Color;
  const other: Color = turn === 'w' ? 'b' : 'w';
  const k = kingSquare(b, other)!;
  if (attackersOf(b, k, turn).length) errors.push(`O rei das ${SIDE[other]} está em xeque, mas a vez é das ${SIDE[turn]}. Troque de quem é a vez.`);
  if (errors.length) return errors;

  let c: Chess;
  try {
    c = new Chess(fen);
  } catch (e) {
    return [`Posição inválida (${e instanceof Error ? e.message : String(e)}).`];
  }
  if (c.isCheckmate()) errors.push(`Essa posição já é xeque-mate: não há partida para jogar.`);
  else if (c.isStalemate()) errors.push('Essa posição já é afogamento (empate): quem joga não tem lances.');
  else if (c.isInsufficientMaterial()) errors.push('Material insuficiente para dar mate: a partida já seria empate.');
  return errors;
}

/** Coloca/tira uma peça: clicar com a mesma peça numa casa ocupada por ela remove. */
export function placePiece(placement: Placement, square: string, piece: PieceCode | null): Placement {
  const next = { ...placement };
  if (!piece || next[square] === piece) delete next[square];
  else {
    // Só um rei de cada cor: colocar outro move o rei
    if (piece[1] === 'K') for (const [s, p] of Object.entries(next)) if (p === piece) delete next[s];
    next[square] = piece;
  }
  return next;
}
