/**
 * Leitor de texto (Tesseract) rodando no aparelho. Os arquivos ficam em /ocr (copiados no build)
 * e são guardados pelo service worker no primeiro uso, para funcionar sem internet depois.
 */
import type { Worker } from 'tesseract.js';

let workerPromise: Promise<Worker> | null = null;

export type OcrProgress = (status: string, progress: number) => void;

const STATUS: Record<string, string> = {
  'loading tesseract core': 'Preparando o leitor de texto',
  'initializing tesseract': 'Preparando o leitor de texto',
  'loading language traineddata': 'Baixando o leitor de texto (só na primeira vez)',
  'initializing api': 'Preparando o leitor de texto',
  'recognizing text': 'Lendo os lances',
};

let onProgress: OcrProgress | null = null;

async function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, OEM, PSM } = await import('tesseract.js');
      const base = `${location.origin}/ocr`;
      const w = await createWorker('eng', OEM.LSTM_ONLY, {
        workerPath: `${base}/worker.min.js`,
        corePath: base,
        langPath: base,
        workerBlobURL: false,
        logger: (m) => onProgress?.(STATUS[m.status] ?? m.status, m.progress),
      });
      await w.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
        preserve_interword_spaces: '1',
      });
      return w;
    })();
    workerPromise.catch(() => (workerPromise = null));
  }
  return workerPromise;
}

/** Versão da imagem para o leitor: tons de cinza, contraste esticado e, se pedido, ampliada (letras pequenas). */
export function prepareForOcr(source: HTMLCanvasElement, zoom = 1): HTMLCanvasElement {
  const scale = Math.min(zoom, 3000 / source.width);
  const c = document.createElement('canvas');
  c.width = Math.round(source.width * scale);
  c.height = Math.round(source.height * scale);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, c.width, c.height);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const hist = new Uint32Array(256);
  const gray = new Uint8ClampedArray(c.width * c.height);
  for (let i = 0; i < gray.length; i++) {
    gray[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    hist[gray[i]]++;
  }
  const pct = (p: number) => {
    let acc = 0;
    for (let v = 0; v < 256; v++) if ((acc += hist[v]) >= gray.length * p) return v;
    return 255;
  };
  const lo = pct(0.02);
  const hi = pct(0.9);
  const k = 255 / Math.max(1, hi - lo);
  for (let i = 0; i < gray.length; i++) {
    const v = Math.max(0, Math.min(255, (gray[i] - lo) * k));
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/**
 * Lê o texto em três versões da imagem (como está, com mais contraste, ampliada). Cada versão erra em lugares
 * diferentes; quem chama escolhe a leitura que dá mais lances legais.
 */
export async function readTexts(image: HTMLCanvasElement, progress?: OcrProgress): Promise<string[]> {
  onProgress = progress ?? null;
  try {
    const w = await getWorker();
    const out: string[] = [];
    for (const img of [image, prepareForOcr(image, 1), prepareForOcr(image, 2)]) out.push((await w.recognize(img)).data.text);
    return out;
  } finally {
    onProgress = null;
  }
}
