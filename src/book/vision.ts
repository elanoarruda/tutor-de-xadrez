/**
 * Reconhecimento de diagramas de livro na foto, todo no aparelho.
 *
 * 1. A pessoa marca os 4 cantos do tabuleiro; a foto é "desentortada" para um quadrado (homografia).
 * 2. Cada casa vira um vetor pequeno (12×12, média por área: as hachuras das casas escuras somem).
 * 3. Cada casa é comparada com modelos: as peças do app desenhadas sobre o fundo medido na foto
 *    e, principalmente, casas que a pessoa já corrigiu antes (o app aprende o estilo do livro).
 * 4. Regras do xadrez arrumam o resultado: um rei de cada cor, nada de peões na 1ª e 8ª fileiras.
 *
 * Tudo aqui é cálculo puro sobre tons de cinza (0 = tinta, 1 = papel), para poder testar sem navegador.
 */

export type Pt = [number, number];
/** Peça no formato do editor ("wK", "bP"...) ou casa vazia. */
export type Label = 'wK' | 'wQ' | 'wR' | 'wB' | 'wN' | 'wP' | 'bK' | 'bQ' | 'bR' | 'bB' | 'bN' | 'bP' | 'empty';
export const PIECES: Exclude<Label, 'empty'>[] = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];

/** Lado do vetor de cada casa. */
export const FS = 12;
/** Tamanho (px) de cada casa no tabuleiro desentortado. */
export const CELL = 40;

export interface Gray {
  data: Float32Array;
  w: number;
  h: number;
}

/** Imagem RGBA → tons de cinza 0..1. */
export function toGray(rgba: Uint8ClampedArray, w: number, h: number): Gray {
  const data = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) data[i] = (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]) / 255;
  return { data, w, h };
}

/** Resolve A·x = b (eliminação de Gauss com pivô). */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-12) throw new Error('cantos inválidos');
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}

/** Homografia que leva os pontos `from` nos pontos `to` (4 pares). Devolve a matriz 3×3 em linha. */
export function homography(from: Pt[], to: Pt[]): number[] {
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = from[i];
    const [u, v] = to[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  return [...solve(A, b), 1];
}

export function apply(H: number[], [x, y]: Pt): Pt {
  const d = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d];
}

/**
 * Desentorta o tabuleiro: `corners` = a8, h8, h1, a1 (em cima à esquerda, em cima à direita,
 * embaixo à direita, embaixo à esquerda), em pixels da imagem.
 */
export function warpBoard(img: Gray, corners: Pt[]): Gray {
  const S = CELL * 8;
  const H = homography(
    [
      [0, 0],
      [S, 0],
      [S, S],
      [0, S],
    ],
    corners,
  );
  const out = new Float32Array(S * S);
  const { data, w, h } = img;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const [sx, sy] = apply(H, [x + 0.5, y + 0.5]);
      const x0 = Math.max(0, Math.min(w - 2, Math.floor(sx - 0.5)));
      const y0 = Math.max(0, Math.min(h - 2, Math.floor(sy - 0.5)));
      const fx = Math.max(0, Math.min(1, sx - 0.5 - x0));
      const fy = Math.max(0, Math.min(1, sy - 0.5 - y0));
      const i = y0 * w + x0;
      out[y * S + x] = (data[i] * (1 - fx) + data[i + 1] * fx) * (1 - fy) + (data[i + w] * (1 - fx) + data[i + w + 1] * fx) * fy;
    }
  return { data: out, w: S, h: S };
}

/**
 * Estica o contraste: tinta (percentil 0,5) vira 0 e papel (percentil 97) vira 1.
 * O percentil da tinta é baixo porque as hachuras das casas escuras ocupam muito mais área que as peças.
 */
export function normalize(img: Gray): Gray {
  const sorted = Float32Array.from(img.data).sort();
  const lo = sorted[Math.floor(sorted.length * 0.005)];
  const hi = sorted[Math.floor(sorted.length * 0.97)];
  const k = hi - lo > 0.05 ? 1 / (hi - lo) : 1;
  const data = img.data.map((v) => Math.max(0, Math.min(1, (v - lo) * k)));
  return { data, w: img.w, h: img.h };
}

/** Casa escura? (a1 é escura.) `col` 0 = a, `row` 0 = 8ª fileira. */
export const isDark = (col: number, row: number) => (col + row) % 2 === 1;

/** Vetor FS×FS de uma área quadrada da imagem (média por área), com uma margem interna. */
export function featureOf(img: Gray, x0: number, y0: number, size: number, margin = 0.06): Float32Array {
  const f = new Float32Array(FS * FS);
  const inner = size * (1 - 2 * margin);
  const ox = x0 + size * margin;
  const oy = y0 + size * margin;
  const step = inner / FS;
  for (let fy = 0; fy < FS; fy++)
    for (let fx = 0; fx < FS; fx++) {
      let s = 0;
      let n = 0;
      const ys = Math.floor(oy + fy * step);
      const ye = Math.max(ys + 1, Math.floor(oy + (fy + 1) * step));
      const xs = Math.floor(ox + fx * step);
      const xe = Math.max(xs + 1, Math.floor(ox + (fx + 1) * step));
      for (let y = ys; y < ye; y++)
        for (let x = xs; x < xe; x++) {
          s += img.data[Math.min(img.h - 1, y) * img.w + Math.min(img.w - 1, x)];
          n++;
        }
      f[fy * FS + fx] = s / n;
    }
  return f;
}

/** Tom do fundo de uma casa: mediana da borda (onde as peças quase nunca chegam). */
export function cellBackground(img: Gray, col: number, row: number): number {
  const vals: number[] = [];
  const x0 = col * CELL;
  const y0 = row * CELL;
  const b = Math.round(CELL * 0.1);
  for (let y = y0 + 1; y < y0 + CELL - 1; y++)
    for (let x = x0 + 1; x < x0 + CELL - 1; x++) {
      const edge = x - x0 < b || x0 + CELL - x <= b || y - y0 < b || y0 + CELL - y <= b;
      if (edge) vals.push(img.data[y * img.w + x]);
    }
  vals.sort((a, c) => a - c);
  return vals[Math.floor(vals.length / 2)];
}

/** Vetor relativo ao fundo (o que sobra é a peça). */
export function relative(f: Float32Array, bg: number): Float32Array {
  return f.map((v) => v - bg);
}

/** Desfoque em caixa (duas passadas): apaga as hachuras das casas escuras e o ruído da foto. */
export function blur(img: Gray, r = 1): Gray {
  const { w, h } = img;
  let a = img.data;
  for (let pass = 0; pass < 2; pass++) {
    const tmp = new Float32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let s = 0;
        let n = 0;
        for (let dx = -r; dx <= r; dx++) {
          const xx = x + dx;
          if (xx >= 0 && xx < w) {
            s += a[y * w + xx];
            n++;
          }
        }
        tmp[y * w + x] = s / n;
      }
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let s = 0;
        let n = 0;
        for (let dy = -r; dy <= r; dy++) {
          const yy = y + dy;
          if (yy >= 0 && yy < h) {
            s += tmp[yy * w + x];
            n++;
          }
        }
        out[y * w + x] = s / n;
      }
    a = out;
  }
  return { data: a, w, h };
}

/** Deslocamentos testados ao comparar (fração da casa): tolera cantos marcados com pouca precisão. */
const SHIFTS: Pt[] = [-0.06, 0, 0.06].flatMap((dy) => [-0.06, 0, 0.06].map((dx) => [dx, dy] as Pt));

export interface Cell {
  col: number;
  row: number;
  dark: boolean;
  bg: number;
  /** Vetor relativo ao fundo (centrado na casa). */
  rel: Float32Array;
  /** O mesmo vetor com pequenos deslocamentos (para comparar com tolerância). */
  shifted: Float32Array[];
  /** Quantidade de tinta (energia do vetor): separa casa vazia de ocupada. */
  energy: number;
  /** Fração de tinta bem escura no miolo: separa peça preta (cheia) de branca (só contorno). */
  fill: number;
}

/**
 * Fração de pixels quase pretos no miolo da casa. Peça preta é cheia de tinta; a branca só tem contorno,
 * que o desfoque clareia. Não depende da cor da casa (as hachuras também ficam claras com o desfoque).
 */
function fillOf(img: Gray, x0: number, y0: number, size: number): number {
  let n = 0;
  let dark = 0;
  const m = Math.round(size * 0.3);
  for (let y = y0 + m; y < y0 + size - m; y++)
    for (let x = x0 + m; x < x0 + size - m; x++) {
      n++;
      if (img.data[y * img.w + x] < 0.3) dark++;
    }
  return dark / n;
}

function energyOf(rel: Float32Array): number {
  let s = 0;
  for (const v of rel) s += v * v;
  return s / rel.length;
}

/** As 64 casas do tabuleiro desentortado. */
export function cells(board: Gray): Cell[] {
  const img = blur(normalize(board));
  const out: Cell[] = [];
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 8; col++) {
      const bg = cellBackground(img, col, row);
      const x0 = col * CELL;
      const y0 = row * CELL;
      const shifted = SHIFTS.map(([dx, dy]) => relative(featureOf(img, x0 + dx * CELL, y0 + dy * CELL, CELL), bg));
      const rel = shifted[4];
      out.push({ col, row, dark: isDark(col, row), bg, rel, shifted, energy: energyOf(rel), fill: fillOf(img, x0, y0, CELL) });
    }
  return out;
}

/** Peça desenhada (tons de cinza + transparência), num quadrado de `size` px. */
export interface PieceRaster {
  label: Exclude<Label, 'empty'>;
  gray: Float32Array;
  alpha: Float32Array;
  size: number;
}

/** Um modelo: vetor relativo ao fundo, com a cor da casa onde foi visto. */
export interface Template {
  label: Label;
  dark: boolean;
  rel: number[];
  /** Aprendido de uma correção (vale mais que os desenhados). */
  learned?: boolean;
  /** Tinta (energia) e preenchimento medidos na casa (só nos aprendidos). */
  energy?: number;
  fill?: number;
}

/** Desenha a peça sobre um fundo liso de tom `bg`, com escala e deslocamento, e tira o vetor relativo. */
export function synthTemplate(p: PieceRaster, bg: number, scale = 1, dx = 0, dy = 0): Float32Array {
  const S = p.size;
  const img = new Float32Array(S * S).fill(bg);
  const k = 1 / scale;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const sx = Math.round((x - S / 2 - dx * S) * k + S / 2);
      const sy = Math.round((y - S / 2 - dy * S) * k + S / 2);
      if (sx < 0 || sy < 0 || sx >= S || sy >= S) continue;
      const a = p.alpha[sy * S + sx];
      img[y * S + x] = a * p.gray[sy * S + sx] + (1 - a) * bg;
    }
  return relative(featureOf(blur({ data: img, w: S, h: S }), 0, 0, S), bg);
}

/** Modelos desenhados para esta foto, com os fundos medidos nas casas claras e escuras. */
export function synthTemplates(pieces: PieceRaster[], bgLight: number, bgDark: number): Template[] {
  const out: Template[] = [];
  const variants: [number, number, number][] = [
    [1, 0, 0],
    [0.86, 0, 0.03],
    [0.72, 0, 0.06],
    [0.62, 0, 0],
  ];
  for (const dark of [false, true]) {
    const bg = dark ? bgDark : bgLight;
    for (const p of pieces) for (const [s, dx, dy] of variants) out.push({ label: p.label, dark, rel: Array.from(synthTemplate(p, bg, s, dx, dy)) });
  }
  return out;
}

function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    ab += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}

/** Limiar que melhor separa os valores em dois grupos (método de Otsu) e quão bem separa (0..1). */
export function otsu(values: number[]): { threshold: number; separation: number } {
  const s = [...values].sort((a, b) => a - b);
  const n = s.length;
  const total = s.reduce((a, b) => a + b, 0);
  const mean = total / n;
  const variance = s.reduce((a, v) => a + (v - mean) ** 2, 0) / n || 1e-12;
  let best = -1;
  let threshold = s[0];
  let left = 0;
  for (let k = 1; k < n; k++) {
    left += s[k - 1];
    const ma = left / k;
    const mb = (total - left) / (n - k);
    const between = (k * (n - k) * (ma - mb) ** 2) / (n * n);
    if (between > best) [best, threshold] = [between, (s[k - 1] + s[k]) / 2];
  }
  return { threshold, separation: best / variance };
}

export interface Guess {
  /** Custo de cada rótulo (menor = mais provável). */
  scores: Record<Label, number>;
  label: Label;
}

/**
 * Classifica as 64 casas em três decisões:
 * 1) tem peça? (tinta acima do limiar desta foto); 2) branca ou preta? (preenchimento escuro);
 * 3) qual peça? (formato, comparado com tolerância a pequenos deslocamentos).
 * As casas corrigidas antes (`learned`) calibram os limiares e são os modelos preferidos.
 */
export function classifyAll(cs: Cell[], templates: Template[]): Guess[] {
  const learned = templates.filter((t) => t.learned);
  const logE = cs.map((c) => Math.log(1e-6 + c.energy));
  // 1) Ocupação: limiar da foto; casas corrigidas antes ajustam (meio do caminho entre vazias e ocupadas)
  let occT = otsu(logE).threshold;
  const lv = learned.filter((t) => t.energy !== undefined);
  const le = lv.filter((t) => t.label === 'empty').map((t) => Math.log(1e-6 + t.energy!));
  const lp = lv.filter((t) => t.label !== 'empty').map((t) => Math.log(1e-6 + t.energy!));
  if (le.length && lp.length) occT = (occT + (Math.max(...le) + Math.min(...lp)) / 2) / 2;
  // 2) Cor: preenchimento das casas ocupadas
  const occupied = cs.filter((_, i) => logE[i] > occT);
  // Em escala logarítmica: as brancas ficam juntas perto de zero e as pretas (de peão a dama) não se espalham tanto.
  // Primeiro o que a própria foto mostra (dois grupos bem separados); senão, as correções antigas; senão, um valor fixo.
  const lf = (f: number) => Math.log(f + 0.03);
  let fillT = lf(0.1);
  const wf = lv.filter((t) => t.label[0] === 'w').map((t) => lf(t.fill!));
  const bf = lv.filter((t) => t.label[0] === 'b').map((t) => lf(t.fill!));
  const o = occupied.length >= 4 ? otsu(occupied.map((c) => lf(c.fill))) : null;
  // Quanto pesa a cor medida: muito, quando a foto separa bem os dois grupos
  let colorWeight = 0.6;
  if (o && o.separation > 0.85) [fillT, colorWeight] = [o.threshold, 2];
  else if (o && o.separation > 0.6) [fillT, colorWeight] = [o.threshold, 1];
  else if (wf.length && bf.length) [fillT, colorWeight] = [(Math.max(...wf) + Math.min(...bf)) / 2, 1];
  return cs.map((c, i) => {
    const pOcc = 1 / (1 + Math.exp(-(logE[i] - occT) * 3));
    const pBlack = 1 / (1 + Math.exp(-(lf(c.fill) - fillT) * 6));
    const scores = Object.fromEntries([...PIECES, 'empty'].map((l) => [l, Infinity])) as Record<Label, number>;
    scores.empty = pOcc * 2;
    for (const t of templates) {
      if (t.label === 'empty') continue;
      if (t.dark !== c.dark && !t.learned) continue;
      let sim = -1;
      for (const v of c.shifted) sim = Math.max(sim, cosine(v, t.rel));
      let cost = 1 - sim;
      if (t.learned) cost -= 0.08;
      if (t.dark !== c.dark) cost += 0.12;
      cost += (1 - pOcc) * 2 + (t.label[0] === 'b' ? 1 - pBlack : pBlack) * colorWeight;
      if (cost < scores[t.label]) scores[t.label] = cost;
    }
    let label: Label = 'empty';
    for (const l of Object.keys(scores) as Label[]) if (scores[l] < scores[label]) label = l;
    return { scores, label };
  });
}

/**
 * Depois que a pessoa corrige a casa `i`, aplica a mesma correção às casas praticamente iguais a ela
 * nesta foto (mesma peça impressa). Só copia quando a semelhança é altíssima, para nunca piorar o que estava certo.
 */
export function propagate(cs: Cell[], labels: Label[], locked: Set<number>, i: number, label: Label, minSim = 0.96): Label[] {
  const out = [...labels];
  out[i] = label;
  for (let j = 0; j < cs.length; j++) {
    if (j === i || locked.has(j)) continue;
    // Mesma cor de peça (preenchimento parecido) e mesma quantidade de tinta
    if (Math.abs(Math.log(cs[j].fill + 0.03) - Math.log(cs[i].fill + 0.03)) > 0.7) continue;
    if (Math.abs(Math.log((cs[j].energy + 1e-6) / (cs[i].energy + 1e-6))) > 0.5) continue;
    let sim = -1;
    for (const v of cs[j].shifted) sim = Math.max(sim, cosine(v, cs[i].rel));
    if (sim >= (cs[j].dark === cs[i].dark ? minSim : minSim + 0.01)) out[j] = label;
  }
  return out;
}

/** Melhor rótulo de uma casa entre os permitidos. */
function bestAmong(g: Guess, allowed: (l: Label) => boolean): Label {
  let best: Label = 'empty';
  let bd = Infinity;
  for (const l of Object.keys(g.scores) as Label[]) if (allowed(l) && g.scores[l] < bd) [best, bd] = [l, g.scores[l]];
  return best;
}

/**
 * Aplica as regras: exatamente um rei de cada cor (o mais parecido) e nenhum peão na 1ª ou 8ª fileira.
 * `guesses` na ordem de `cells` (linha 0 = 8ª fileira).
 */
export function enforceRules(guesses: Guess[]): Label[] {
  const labels = guesses.map((g, i) => {
    const row = Math.floor(i / 8);
    if ((row === 0 || row === 7) && (g.label === 'wP' || g.label === 'bP')) return bestAmong(g, (l) => l !== 'wP' && l !== 'bP');
    return g.label;
  });
  for (const k of ['wK', 'bK'] as const) {
    const idx = labels.map((l, i) => (l === k ? i : -1)).filter((i) => i >= 0);
    if (idx.length > 1) {
      idx.sort((a, b) => guesses[a].scores[k] - guesses[b].scores[k]);
      for (const i of idx.slice(1)) labels[i] = bestAmong(guesses[i], (l) => l !== k && !(Math.floor(i / 8) % 7 === 0 && l.endsWith('P')));
    } else if (!idx.length) {
      // Nenhum rei visto: a casa com peça da mesma cor que mais se parece com um rei
      let best = -1;
      let margin = Infinity;
      guesses.forEach((g, i) => {
        if (labels[i] === 'empty' || labels[i][0] !== k[0]) return;
        const m = g.scores[k] - g.scores[labels[i]];
        if (m < margin) [best, margin] = [i, m];
      });
      if (best >= 0) labels[best] = k;
    }
  }
  return labels;
}

/** Rótulos (linha 0 = 8ª fileira) → posição do editor ({ e4: 'wP', ... }). */
export function toPlacement(labels: Label[], flipped = false): Record<string, Exclude<Label, 'empty'>> {
  const out: Record<string, Exclude<Label, 'empty'>> = {};
  labels.forEach((l, i) => {
    if (l === 'empty') return;
    let col = i % 8;
    let row = Math.floor(i / 8);
    if (flipped) [col, row] = [7 - col, 7 - row];
    out[`${'abcdefgh'[col]}${8 - row}`] = l;
  });
  return out;
}

/** Modelos aprendidos a partir de uma posição corrigida pela pessoa. Limita a quantidade por rótulo e cor de casa. */
export function learn(old: Template[], cellsSeen: Cell[], truth: Label[], perClass = 8): Template[] {
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  const fresh: Template[] = cellsSeen.map((c, i) => ({
    label: truth[i],
    dark: c.dark,
    rel: Array.from(c.rel, r3),
    learned: true,
    energy: Math.round(c.energy * 1e6) / 1e6,
    fill: r3(c.fill),
  }));
  const all = [...fresh, ...old.filter((t) => t.learned)];
  const count = new Map<string, number>();
  return all.filter((t) => {
    const key = `${t.label}:${t.dark}`;
    const n = count.get(key) ?? 0;
    count.set(key, n + 1);
    return n < (t.label === 'empty' ? 6 : perClass);
  });
}

/** Reconhece o tabuleiro inteiro. */
export function recognize(board: Gray, pieces: PieceRaster[], learned: Template[]): { labels: Label[]; cells: Cell[] } {
  const cs = cells(board);
  const median = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const bgLight = median(cs.filter((c) => !c.dark).map((c) => c.bg));
  const bgDark = median(cs.filter((c) => c.dark).map((c) => c.bg));
  const templates = [...synthTemplates(pieces, bgLight, bgDark), ...learned];
  return { labels: enforceRules(classifyAll(cs, templates)), cells: cs };
}
