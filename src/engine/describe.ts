import type { Score } from './types';
import { scoreToWinPercent } from './winChance';

/** Descrição em palavras da avaliação (do ponto de vista das brancas). */
export function describeScore(score: Score): string {
  if (score.type === 'mate') {
    const side = score.value > 0 ? 'As brancas' : 'As pretas';
    const n = Math.abs(score.value);
    return `${side} dão mate em ${n} lance${n > 1 ? 's' : ''}`;
  }
  const w = scoreToWinPercent(score);
  const side = w >= 50 ? 'brancas' : 'pretas';
  const d = Math.abs(w - 50);
  if (d < 5) return 'Posição equilibrada';
  if (d < 15) return `Pequena vantagem das ${side}`;
  if (d < 30) return `Vantagem clara das ${side}`;
  return `Vantagem decisiva das ${side}`;
}
