import { Chess } from 'chess.js';
import type { PositionAnalysis } from './types';

/**
 * Níveis do computador. Combina Skill Level e profundidade do Stockfish com uma chance de
 * lance aleatório nos níveis baixos (o Stockfish no Skill Level 0 ainda é forte demais para quem começa).
 * Os ratings são aproximados.
 */
export interface BotLevel {
  level: number;
  name: string;
  rating: string;
  skill: number;
  depth: number;
  /** Probabilidade de jogar um lance legal qualquer. */
  random: number;
  /** Tempo mínimo de "pensamento" (ms), para o lance não aparecer instantâneo. */
  minDelay: number;
}

export const BOT_LEVELS: BotLevel[] = [
  { level: 1, name: 'Iniciante', rating: '~400', skill: 0, depth: 1, random: 0.3, minDelay: 500 },
  { level: 2, name: 'Novato', rating: '~600', skill: 0, depth: 2, random: 0.15, minDelay: 500 },
  { level: 3, name: 'Aprendiz', rating: '~800', skill: 2, depth: 3, random: 0.08, minDelay: 600 },
  { level: 4, name: 'Casual', rating: '~1000', skill: 5, depth: 5, random: 0.03, minDelay: 600 },
  { level: 5, name: 'Clube', rating: '~1200', skill: 8, depth: 7, random: 0, minDelay: 700 },
  { level: 6, name: 'Intermediário', rating: '~1400', skill: 11, depth: 9, random: 0, minDelay: 700 },
  { level: 7, name: 'Avançado', rating: '~1700', skill: 15, depth: 12, random: 0, minDelay: 800 },
  { level: 8, name: 'Mestre', rating: '~2000+', skill: 20, depth: 15, random: 0, minDelay: 800 },
];

export function botLevel(n: number): BotLevel {
  return BOT_LEVELS[Math.max(1, Math.min(8, Math.round(n))) - 1];
}

/**
 * Escolhe o lance do computador.
 * `rng` é injetável para os testes serem determinísticos.
 */
export function chooseBotMove(fen: string, analysis: PositionAnalysis | null, lv: BotLevel, rng: () => number = Math.random): string | null {
  const c = new Chess(fen);
  const legal = c.moves({ verbose: true });
  if (!legal.length) return null;
  const toUci = (m: (typeof legal)[number]) => m.from + m.to + (m.promotion ?? '');
  if (rng() < lv.random) return toUci(legal[Math.floor(rng() * legal.length)]);
  const engineMove = analysis?.bestmove ?? analysis?.lines[0]?.pv[0];
  if (engineMove && legal.some((m) => toUci(m) === engineMove)) return engineMove;
  return toUci(legal[Math.floor(rng() * legal.length)]);
}
