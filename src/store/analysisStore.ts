import { create } from 'zustand';
import type { PositionAnalysis } from '../engine/types';
import { positionKey } from '../engine/pv';

export type EngineStatus = 'carregando' | 'pronto' | 'erro';

/** Profundidade da análise ao vivo: resultado rápido a partir de 12, refinado até 18. */
export const LIVE_DEPTH = 18;
export const QUICK_DEPTH = 12;
export const LIVE_MULTIPV = 3;
/** Revisão em segundo plano de todas as posições da partida. */
export const REVIEW_DEPTH = 14;
export const REVIEW_MULTIPV = 3;
/** Busca da ameaça (lance nulo): rápida ao vivo, um pouco mais funda na revisão. */
export const THREAT_DEPTH = 10;
export const REVIEW_THREAT_DEPTH = 12;

interface AnalysisState {
  status: EngineStatus;
  /** Resultados por posição (chave sem contadores de lance). */
  results: Record<string, PositionAnalysis>;
  /** Melhor lance visível? Oculto por padrão — o jogador pede. */
  showBest: boolean;
  /** Nível de dica revelado para uma posição (0 = nenhuma). Volta a 0 quando a posição muda. */
  hint: { key: string; level: number };
  /** Progresso da revisão da partida inteira. */
  review: { done: number; total: number };
  setReview: (r: { done: number; total: number }) => void;
  nextHint: (fen: string) => number;
  setStatus: (s: EngineStatus) => void;
  put: (a: PositionAnalysis) => void;
  setShowBest: (v: boolean) => void;
}

export const useAnalysis = create<AnalysisState>((set) => ({
  status: 'carregando',
  results: {},
  showBest: false,
  hint: { key: '', level: 0 },
  review: { done: 0, total: 0 },
  setReview: (review) => set({ review }),
  nextHint: (fen) => {
    const key = positionKey(fen);
    const cur = useAnalysis.getState().hint;
    const level = Math.min(3, (cur.key === key ? cur.level : 0) + 1);
    set({ hint: { key, level } });
    return level;
  },
  setStatus: (status) => set({ status }),
  put: (a) =>
    set((s) => {
      const key = positionKey(a.fen);
      const prev = s.results[key];
      // Nunca troca um resultado mais profundo por um mais raso
      if (prev && (prev.done || prev.depth > a.depth) && !(a.done && a.depth >= prev.depth)) return s;
      return { results: { ...s.results, [key]: a } };
    }),
  setShowBest: (showBest) => set({ showBest }),
}));

export function selectHintLevel(fen: string) {
  return (s: AnalysisState) => (s.hint.key === positionKey(fen) ? s.hint.level : 0);
}

export function selectAnalysisFor(fen: string) {
  return (s: AnalysisState) => s.results[positionKey(fen)] ?? null;
}
