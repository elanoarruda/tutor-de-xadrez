export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q';

/** Valores clássicos usados para ensinar iniciantes. */
export const PIECE_VALUES: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

/** Pontos de uma captura (0 se não houve). */
export const captureValue = (captured?: string): number => PIECE_VALUES[captured as PieceType] ?? 0;

const START_COUNT: Record<PieceType, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const ORDER: PieceType[] = ['q', 'r', 'b', 'n', 'p'];

export interface MaterialInfo {
  /** Peças que cada lado CAPTUROU do adversário (ordenadas da mais valiosa). */
  capturedBy: { w: PieceType[]; b: PieceType[] };
  /** Pontos de material de cada lado no tabuleiro. */
  points: { w: number; b: number };
  /** Vantagem das brancas em pontos (negativo = pretas à frente). */
  diff: number;
}

/** Conta material a partir da FEN. */
export function materialFromFen(fen: string): MaterialInfo {
  const count = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const ch of fen.split(' ')[0]) {
    const t = ch.toLowerCase() as PieceType;
    if (!(t in PIECE_VALUES)) continue;
    count[ch === t ? 'b' : 'w'][t]++;
  }
  const points = { w: 0, b: 0 };
  for (const side of ['w', 'b'] as const)
    for (const t of ORDER) points[side] += count[side][t] * PIECE_VALUES[t];

  // Peças que faltam de um lado foram capturadas pelo outro.
  // Promoções: um peão que virou dama conta como "peão a menos, dama a mais" — limitamos em 0.
  const missing = (side: 'w' | 'b'): PieceType[] => {
    const out: PieceType[] = [];
    let promoted = 0;
    for (const t of ['q', 'r', 'b', 'n'] as const) promoted += Math.max(0, count[side][t] - START_COUNT[t]);
    for (const t of ORDER) {
      let n = START_COUNT[t] - count[side][t];
      if (t === 'p') n -= promoted; // peões promovidos não foram capturados
      for (let i = 0; i < n; i++) out.push(t);
    }
    return out;
  };
  return { capturedBy: { w: missing('b'), b: missing('w') }, points, diff: points.w - points.b };
}
