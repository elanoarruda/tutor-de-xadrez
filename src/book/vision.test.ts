import { describe, expect, it } from 'vitest';
import { apply, CELL, enforceRules, homography, learn, PIECES, recognize, toPlacement, warpBoard, type Gray, type Guess, type Label, type PieceRaster, type Pt } from './vision';

/** "Peças" de teste: formas diferentes (contorno escuro; brancas com miolo claro, pretas cheias). */
function fakePieces(size = 40, style = 0): PieceRaster[] {
  return PIECES.map((label, k) => {
    const gray = new Float32Array(size * size);
    const alpha = new Float32Array(size * size);
    const kind = k % 6;
    const white = label[0] === 'w';
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = x / size - 0.5;
        const v = y / size - 0.5 + style * 0.03;
        // Cada tipo de peça tem uma silhueta diferente
        const shapes = [
          Math.abs(u) < 0.3 && Math.abs(v) < 0.4 && !(Math.abs(u) < 0.1 && v < -0.2), // rei
          Math.hypot(u, v) < 0.38, // dama
          Math.abs(u) < 0.32 && Math.abs(v) < 0.32, // torre
          Math.abs(u) + Math.abs(v) < 0.4, // bispo
          u > -0.3 && v > -0.35 && u < 0.3 && v < 0.38 && u + v > -0.25, // cavalo
          Math.hypot(u, v - 0.1) < 0.22, // peão
        ];
        const inside = shapes[kind];
        if (!inside) continue;
        alpha[y * size + x] = 1;
        const border = !shapes[kind] || [-2, 2].some((d) => {
          const uu = (x + d) / size - 0.5;
          const vv = (y + d) / size - 0.5 + style * 0.03;
          const s2 = [
            Math.abs(uu) < 0.3 && Math.abs(vv) < 0.4,
            Math.hypot(uu, vv) < 0.38,
            Math.abs(uu) < 0.32 && Math.abs(vv) < 0.32,
            Math.abs(uu) + Math.abs(vv) < 0.4,
            uu > -0.3 && vv > -0.35 && uu < 0.3 && vv < 0.38 && uu + vv > -0.25,
            Math.hypot(uu, vv - 0.1) < 0.22,
          ][kind];
          return !s2;
        });
        gray[y * size + x] = border ? 0 : white ? 1 : 0.05;
      }
    return { label, gray, alpha, size };
  });
}

/** Desenha um diagrama "de livro" (casas escuras hachuradas) com as peças dadas. */
function drawDiagram(position: (Label | null)[], pieces: PieceRaster[]): Gray {
  const S = CELL * 8;
  const data = new Float32Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const col = Math.floor(x / CELL);
      const row = Math.floor(y / CELL);
      const dark = (col + row) % 2 === 1;
      let v = dark ? ((x + y) % 4 < 2 ? 0.25 : 1) : 1; // hachura diagonal
      const p = position[row * 8 + col];
      if (p) {
        const r = pieces.find((q) => q.label === p)!;
        const px = Math.floor(((x % CELL) / CELL) * r.size);
        const py = Math.floor(((y % CELL) / CELL) * r.size);
        const a = r.alpha[py * r.size + px];
        v = a * r.gray[py * r.size + px] + (1 - a) * v;
      }
      data[y * S + x] = v;
    }
  return { data, w: S, h: S };
}

/** Coloca o diagrama numa "foto" maior, em perspectiva, com papel amarelado e ruído. */
function photograph(diagram: Gray, corners: Pt[], w = 700, h = 800, seed = 1): Gray {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const S = diagram.w;
  const H = homography(corners, [
    [0, 0],
    [S, 0],
    [S, S],
    [0, S],
  ]);
  const data = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [u, v] = apply(H, [x, y]);
      let val = 0.85;
      if (u >= 0 && v >= 0 && u < S && v < S) val = 0.15 + 0.7 * diagram.data[Math.floor(v) * S + Math.floor(u)];
      // Luz mais fraca de um lado + ruído
      data[y * w + x] = val * (0.8 + 0.2 * (x / w)) + (rnd() - 0.5) * 0.06;
    }
  return { data, w, h };
}

const START: (Label | null)[] = [
  ...(['bR', 'bN', 'bB', 'bQ', 'bK', 'bB', 'bN', 'bR'] as Label[]),
  ...Array(8).fill('bP'),
  ...Array(32).fill(null),
  ...Array(8).fill('wP'),
  ...(['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR'] as Label[]),
];

const MIDDLE: (Label | null)[] = Array(64).fill(null);
Object.entries({ 4: 'bK', 3: 'bQ', 12: 'bP', 21: 'bN', 27: 'wP', 35: 'wB', 50: 'wP', 60: 'wK', 63: 'wR', 0: 'bR', 42: 'wN', 17: 'bB' } as Record<number, Label>).forEach(
  ([i, l]) => (MIDDLE[Number(i)] = l),
);

const corners: Pt[] = [
  [120, 140],
  [600, 110],
  [640, 650],
  [90, 690],
];

const accuracy = (got: Label[], want: (Label | null)[]) => got.filter((l, i) => l === (want[i] ?? 'empty')).length / 64;

describe('reconhecimento de diagramas', () => {
  it('homografia leva os cantos certinho', () => {
    const H = homography(
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      corners,
    );
    corners.forEach((c, i) => {
      const p = apply(H, ([[0, 0], [1, 0], [1, 1], [0, 1]] as Pt[])[i]);
      expect(p[0]).toBeCloseTo(c[0], 6);
      expect(p[1]).toBeCloseTo(c[1], 6);
    });
  });

  it('reconhece um diagrama hachurado fotografado em perspectiva', () => {
    const pieces = fakePieces();
    for (const pos of [START, MIDDLE]) {
      const photo = photograph(drawDiagram(pos, pieces), corners);
      const { labels } = recognize(warpBoard(photo, corners), pieces, []);
      expect(accuracy(labels, pos)).toBeGreaterThanOrEqual(62 / 64);
    }
  });

  it('aprende com a correção quando o livro usa outro desenho de peças', () => {
    const app = fakePieces(40, 0);
    const book = fakePieces(40, 3); // peças do livro um pouco diferentes
    const photo1 = photograph(drawDiagram(START, book), corners, 700, 800, 7);
    const first = recognize(warpBoard(photo1, corners), app, []);
    const learned = learn([], first.cells, START.map((l) => l ?? 'empty'));
    // Outra posição do mesmo livro, outra foto
    const photo2 = photograph(drawDiagram(MIDDLE, book), corners.map(([x, y]) => [x + 5, y - 4] as Pt), 700, 800, 11);
    const before = accuracy(recognize(warpBoard(photo2, corners.map(([x, y]) => [x + 5, y - 4] as Pt)), app, []).labels, MIDDLE);
    const after = accuracy(recognize(warpBoard(photo2, corners.map(([x, y]) => [x + 5, y - 4] as Pt)), app, learned).labels, MIDDLE);
    expect(after).toBeGreaterThanOrEqual(before);
    expect(after).toBeGreaterThanOrEqual(62 / 64);
  });

  it('regras: um rei de cada cor e nada de peão na última fileira', () => {
    const g = (scores: Partial<Record<Label, number>>): Guess => {
      const all = Object.fromEntries([...PIECES, 'empty'].map((l) => [l, 10])) as Record<Label, number>;
      Object.assign(all, scores);
      const label = (Object.keys(all) as Label[]).reduce((a, b) => (all[b] < all[a] ? b : a));
      return { scores: all, label };
    };
    const guesses: Guess[] = Array.from({ length: 64 }, () => g({ empty: 0 }));
    guesses[4] = g({ bK: 1, bQ: 2 });
    guesses[5] = g({ bK: 0.5, bB: 1 }); // dois reis pretos: fica o mais parecido
    guesses[0] = g({ bP: 1, bR: 2 }); // peão na 8ª fileira vira torre
    guesses[60] = g({ wQ: 1, wK: 1.5 }); // nenhum rei branco: a peça branca mais parecida vira rei
    const labels = enforceRules(guesses);
    expect(labels[5]).toBe('bK');
    expect(labels[4]).toBe('bQ');
    expect(labels[0]).toBe('bR');
    expect(labels[60]).toBe('wK');
    expect(toPlacement(labels)).toMatchObject({ f8: 'bK', e8: 'bQ', a8: 'bR', e1: 'wK' });
    expect(toPlacement(labels, true)).toMatchObject({ c1: 'bK', h1: 'bR', d8: 'wK' });
  });
});
