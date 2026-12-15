/**
 * Mapa de ataques próprio (independente de quem tem a vez), usado pelos detectores.
 * Considera ataques "geométricos": ignora cravadas e se o lance seria legal.
 */
export type Color = 'w' | 'b';
export type PType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export interface Piece {
  t: PType;
  c: Color;
}
export type Board = Map<string, Piece>;

export const VALUE: Record<PType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const FILES = 'abcdefgh';

export const sq = (f: number, r: number) => `${FILES[f]}${r}`;
export const fileOf = (s: string) => FILES.indexOf(s[0]);
export const rankOf = (s: string) => Number(s[1]);
export const opp = (c: Color): Color => (c === 'w' ? 'b' : 'w');
const inside = (f: number, r: number) => f >= 0 && f < 8 && r >= 1 && r <= 8;

export function parseBoard(fen: string): Board {
  const b: Board = new Map();
  const rows = fen.split(' ')[0].split('/');
  rows.forEach((row, i) => {
    const r = 8 - i;
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else {
        const t = ch.toLowerCase() as PType;
        b.set(sq(f, r), { t, c: ch === t ? 'b' : 'w' });
        f++;
      }
    }
  });
  return b;
}

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
export const ROOK_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const BISHOP_DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

export function dirsOf(t: PType): number[][] {
  if (t === 'r') return ROOK_DIRS;
  if (t === 'b') return BISHOP_DIRS;
  if (t === 'q') return [...ROOK_DIRS, ...BISHOP_DIRS];
  return [];
}

/** Casas atacadas pela peça em `s` (inclui casas ocupadas por qualquer cor). */
export function attacksFrom(b: Board, s: string): string[] {
  const p = b.get(s);
  if (!p) return [];
  const f = fileOf(s);
  const r = rankOf(s);
  const out: string[] = [];
  const jump = (offs: number[][]) => {
    for (const [df, dr] of offs) if (inside(f + df, r + dr)) out.push(sq(f + df, r + dr));
  };
  switch (p.t) {
    case 'p': {
      const dr = p.c === 'w' ? 1 : -1;
      jump([[-1, dr], [1, dr]]);
      break;
    }
    case 'n':
      jump(KNIGHT);
      break;
    case 'k':
      jump(KING);
      break;
    default:
      for (const [df, dr] of dirsOf(p.t)) {
        let x = f + df;
        let y = r + dr;
        while (inside(x, y)) {
          const t = sq(x, y);
          out.push(t);
          if (b.has(t)) break;
          x += df;
          y += dr;
        }
      }
  }
  return out;
}

/** Peças da cor `by` que atacam a casa `s`. */
export function attackersOf(b: Board, s: string, by: Color): string[] {
  const out: string[] = [];
  for (const [from, p] of b) if (p.c === by && from !== s && attacksFrom(b, from).includes(s)) out.push(from);
  return out;
}

/** Aplica um lance UCI num tabuleiro (cópia). Trata roque, en passant e promoção. */
export function applyUci(b: Board, uci: string): Board {
  const nb: Board = new Map(b);
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const p = nb.get(from);
  if (!p) return nb;
  nb.delete(from);
  // en passant: peão anda na diagonal para casa vazia
  if (p.t === 'p' && from[0] !== to[0] && !nb.has(to)) nb.delete(`${to[0]}${from[1]}`);
  nb.set(to, uci[4] ? { t: uci[4] as PType, c: p.c } : p);
  // roque: move a torre
  if (p.t === 'k' && Math.abs(fileOf(from) - fileOf(to)) === 2) {
    const r = from[1];
    const [rf, rt] = fileOf(to) === 6 ? ['h', 'f'] : ['a', 'd'];
    const rook = nb.get(`${rf}${r}`);
    if (rook) {
      nb.delete(`${rf}${r}`);
      nb.set(`${rt}${r}`, rook);
    }
  }
  return nb;
}

export function kingSquare(b: Board, c: Color): string | undefined {
  for (const [s, p] of b) if (p.t === 'k' && p.c === c) return s;
  return undefined;
}

/** Casas entre a e b numa linha/coluna/diagonal (exclusivo). Vazio se não alinhadas. */
export function between(a: string, b: string): string[] {
  const fx = fileOf(a), fy = rankOf(a), tx = fileOf(b), ty = rankOf(b);
  const dx = Math.sign(tx - fx), dy = Math.sign(ty - fy);
  if (!(fx === tx || fy === ty || Math.abs(tx - fx) === Math.abs(ty - fy))) return [];
  const out: string[] = [];
  for (let x = fx + dx, y = fy + dy; x !== tx || y !== ty; x += dx, y += dy) out.push(sq(x, y));
  return out;
}
