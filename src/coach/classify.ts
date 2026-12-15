/** Categorias de lance, na ordem de qualidade. */
export type MoveClass = 'livro' | 'melhor' | 'excelente' | 'bom' | 'imprecisao' | 'erro' | 'chance-perdida' | 'capivarada';

/** Imprecisão, erro, chance perdida ou capivarada. */
export const isMistake = (c: MoveClass | undefined | null): boolean =>
  c === 'imprecisao' || c === 'erro' || c === 'chance-perdida' || c === 'capivarada';
/** Erro, chance perdida ou capivarada (os que viram exercício e momento decisivo). */
export const isSerious = (c: MoveClass | undefined | null): boolean => c === 'erro' || c === 'chance-perdida' || c === 'capivarada';

export interface ClassInfo {
  label: string;
  /** Símbolo curto exibido na lista de lances. */
  icon: string;
  /** NAG para PGN anotado ("" quando não há). */
  nag: string;
  /** Classes Tailwind (fundo + texto) — cor sempre acompanhada de ícone e rótulo. */
  badge: string;
}

export const CLASS_INFO: Record<MoveClass, ClassInfo> = {
  livro: { label: 'Lance de livro', icon: '📖', nag: '', badge: 'bg-amber-700 text-white' },
  melhor: { label: 'Melhor', icon: '★', nag: '', badge: 'bg-emerald-600 text-white' },
  excelente: { label: 'Excelente', icon: '!', nag: '', badge: 'bg-emerald-500 text-white' },
  bom: { label: 'Bom', icon: '✓', nag: '', badge: 'bg-sky-600 text-white' },
  imprecisao: { label: 'Imprecisão', icon: '?!', nag: '?!', badge: 'bg-yellow-400 text-stone-900' },
  erro: { label: 'Erro', icon: '?', nag: '?', badge: 'bg-orange-500 text-white' },
  'chance-perdida': { label: 'Chance perdida', icon: '✗', nag: '?', badge: 'bg-rose-500 text-white' },
  capivarada: { label: 'Capivarada', icon: '??', nag: '??', badge: 'bg-red-600 text-white' },
};

/**
 * Limiares de queda de chance de vitória (pontos percentuais), alinhados com a classificação do Chess.com
 * (perda de "expected points": excelente ≤ 0,02 · bom ≤ 0,05 · imprecisão ≤ 0,10 · erro ≤ 0,20 · capivarada > 0,20).
 */
export const THRESHOLDS = { excelente: 2, bom: 5, imprecisao: 5, erro: 10, capivarada: 20 } as const;

export interface ClassifyInput {
  /** Chance de vitória das BRANCAS antes do lance (0–100). */
  winBefore: number;
  /** Chance de vitória das BRANCAS depois do lance (0–100). */
  winAfter: number;
  color: 'w' | 'b';
  playedUci: string;
  /** Melhor lance do motor na posição anterior. */
  bestUci?: string;
  /** Posição resultante está na base de aberturas. */
  isBook?: boolean;
  /** Era o único lance legal. */
  onlyMove?: boolean;
}

/**
 * Versão da régua de classificação, gravada com cada análise. Aumente ao mudar os limiares ou as categorias:
 * análises de versões diferentes não são comparadas entre si.
 * 1 = limites 10/20/30 · 2 = limites do Chess.com (5/10/20) e chance perdida.
 */
export const RULES_VERSION = 2;

/** Queda de chance de vitória de quem jogou (≥ 0). */
export function winLoss(winBefore: number, winAfter: number, color: 'w' | 'b'): number {
  const loss = color === 'w' ? winBefore - winAfter : winAfter - winBefore;
  return Math.max(0, loss);
}

export function classifyMove(i: ClassifyInput): MoveClass {
  if (i.isBook) return 'livro';
  if (i.onlyMove) return 'melhor';
  if (i.bestUci && i.playedUci === i.bestUci) return 'melhor';
  const loss = winLoss(i.winBefore, i.winAfter, i.color);
  if (loss >= THRESHOLDS.capivarada) return 'capivarada';
  if (loss >= THRESHOLDS.erro) return 'erro';
  if (loss >= THRESHOLDS.imprecisao) return 'imprecisao';
  if (loss < THRESHOLDS.excelente) return 'excelente';
  return 'bom';
}
