/** Desenha as peças do app (as mesmas do tabuleiro) em tons de cinza, como modelos para reconhecer diagramas. */
import { PIECES, type PieceRaster } from './vision';

/** Posição com as 12 peças, uma por casa, para tirar os desenhos do tabuleiro escondido. */
export const SAMPLE_FEN = '8/8/8/8/8/8/KQRBNP2/kqrbnp2 w - - 0 1';
const SQUARE: Record<string, string> = { wK: 'a2', wQ: 'b2', wR: 'c2', wB: 'd2', wN: 'e2', wP: 'f2', bK: 'a1', bQ: 'b1', bR: 'c1', bB: 'd1', bN: 'e1', bP: 'f1' };

function svgToRaster(svg: SVGElement, size: number): Promise<{ gray: Float32Array; alpha: Float32Array }> {
  const clone = svg.cloneNode(true) as SVGElement;
  clone.setAttribute('width', String(size));
  clone.setAttribute('height', String(size));
  if (!clone.getAttribute('viewBox')) clone.setAttribute('viewBox', '0 0 45 45');
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, size, size);
      const d = ctx.getImageData(0, 0, size, size).data;
      const gray = new Float32Array(size * size);
      const alpha = new Float32Array(size * size);
      for (let i = 0; i < size * size; i++) {
        alpha[i] = d[i * 4 + 3] / 255;
        gray[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
      }
      resolve({ gray, alpha });
    };
    img.onerror = reject;
    img.src = url;
  });
}

/** Lê os desenhos das peças de um tabuleiro (react-chessboard) já montado com SAMPLE_FEN. */
export async function rastersFrom(container: HTMLElement, size = 40): Promise<PieceRaster[]> {
  const out: PieceRaster[] = [];
  for (const label of PIECES) {
    const svg = container.querySelector<SVGElement>(`[data-square="${SQUARE[label]}"] svg`);
    if (!svg) throw new Error(`peça ${label} não encontrada`);
    out.push({ label, size, ...(await svgToRaster(svg, size)) });
  }
  return out;
}
