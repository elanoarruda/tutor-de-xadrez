/**
 * Precisão no estilo Lichess.
 * Por lance: 103.1668·e^(−0.04354·queda) − 3.1669 (+1 de incerteza), limitado a 0–100.
 * Da partida: média entre a média ponderada por volatilidade e a média harmônica.
 */
export function moveAccuracy(winBeforeMover: number, winAfterMover: number): number {
  if (winAfterMover >= winBeforeMover) return 100;
  const diff = winBeforeMover - winAfterMover;
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * diff) - 3.166924740191411;
  return Math.max(0, Math.min(100, raw + 1));
}

function stdDev(xs: number[]): number {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
}

/**
 * @param whiteWins chance de vitória das brancas em cada posição: [inicial, após lance 1, após lance 2, ...]
 * @param firstColor quem fez o primeiro lance
 * @returns precisão de cada lado (null se o lado não jogou)
 */
export function gameAccuracy(
  whiteWins: number[],
  firstColor: 'w' | 'b' = 'w',
): { w: number | null; b: number | null; perMove: number[] } {
  const n = whiteWins.length - 1;
  if (n <= 0) return { w: null, b: null, perMove: [] };

  const windowSize = Math.max(2, Math.min(8, Math.floor(n / 10)));
  const windows: number[][] = [];
  const first = whiteWins.slice(0, windowSize);
  for (let i = 0; i < Math.min(windowSize, whiteWins.length) - 2; i++) windows.push(first);
  for (let i = 0; i + windowSize <= whiteWins.length; i++) windows.push(whiteWins.slice(i, i + windowSize));
  if (windows.length === 0) windows.push(whiteWins);
  const weights = windows.map((w) => Math.max(0.5, Math.min(12, stdDev(w))));

  const perMove: number[] = [];
  const acc = { w: [] as { a: number; wt: number }[], b: [] as { a: number; wt: number }[] };
  for (let i = 0; i < n; i++) {
    const color: 'w' | 'b' = (i % 2 === 0) === (firstColor === 'w') ? 'w' : 'b';
    const before = color === 'w' ? whiteWins[i] : 100 - whiteWins[i];
    const after = color === 'w' ? whiteWins[i + 1] : 100 - whiteWins[i + 1];
    const a = moveAccuracy(before, after);
    perMove.push(a);
    acc[color].push({ a, wt: weights[Math.min(i, weights.length - 1)] });
  }

  const side = (xs: { a: number; wt: number }[]) => {
    if (xs.length === 0) return null;
    const wsum = xs.reduce((s, x) => s + x.wt, 0);
    const weighted = xs.reduce((s, x) => s + x.a * x.wt, 0) / wsum;
    const harmonic = xs.length / xs.reduce((s, x) => s + 1 / Math.max(x.a, 0.01), 0);
    return (weighted + harmonic) / 2;
  };
  return { w: side(acc.w), b: side(acc.b), perMove };
}
