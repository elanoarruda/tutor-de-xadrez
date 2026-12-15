import type { Score } from './types';

/** Fórmula do Lichess: converte centipeões em chance de vitória (0–100) para quem tem a avaliação. */
export function cpToWinPercent(cp: number): number {
  const c = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}

/** Chance de vitória das BRANCAS (0–100) para um score do ponto de vista das brancas. */
export function scoreToWinPercent(score: Score): number {
  if (score.type === 'mate') {
    if (score.value === 0) return 50; // não deveria acontecer em posição com lances
    return score.value > 0 ? 100 : 0;
  }
  return cpToWinPercent(score.value);
}

/** Texto curto da avaliação: "+1,2", "−0,4", "M3", "−M2". */
export function formatScore(score: Score): string {
  if (score.type === 'mate') {
    const n = Math.abs(score.value);
    return `${score.value < 0 ? '−' : ''}M${n}`;
  }
  const v = score.value / 100;
  const s = Math.abs(v).toFixed(1).replace('.', ',');
  if (Math.abs(v) < 0.05) return '0,0';
  return `${v > 0 ? '+' : '−'}${s}`;
}
