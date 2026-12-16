import { Chess } from 'chess.js';
import { GIVE_UP, materialRisk } from '../coach/advice';
import type { PositionAnalysis, Score } from './types';

/**
 * Níveis do computador. O motor analisa vários lances com pouca profundidade e o nível "enxerga" a nota de
 * cada um com um erro (`noise`): quanto mais baixo, mais ele confunde lances bons com médios. Lances que
 * entregam peça de graça são descartados, a não ser num descuido (`slip`), que só existe nos níveis iniciais.
 * A força foi medida com scripts/calibrate-bot.mjs (rode de novo ao mudar os parâmetros): é a escala do motor,
 * ancorada no UCI_Elo 1320, e só aproxima o rating de uma pessoa.
 */
export interface BotLevel {
  level: number;
  name: string;
  rating: string;
  depth: number;
  /** Quantos lances o motor avalia. */
  multiPv: number;
  /** Erro médio (centipeões) com que o nível enxerga a nota de cada lance. 0 = joga o melhor. */
  noise: number;
  /** Probabilidade de um descuido: não perceber que o lance entrega uma peça. */
  slip: number;
  /** Tempo mínimo de "pensamento" (ms), para o lance não aparecer instantâneo. */
  minDelay: number;
}

export const BOT_LEVELS: BotLevel[] = [
  { level: 1, name: 'Iniciante', rating: '~400', depth: 2, multiPv: 24, noise: 235, slip: 0.08, minDelay: 500 },
  { level: 2, name: 'Novato', rating: '~600', depth: 2, multiPv: 20, noise: 155, slip: 0.04, minDelay: 500 },
  { level: 3, name: 'Aprendiz', rating: '~800', depth: 3, multiPv: 16, noise: 130, slip: 0, minDelay: 600 },
  { level: 4, name: 'Casual', rating: '~1000', depth: 4, multiPv: 12, noise: 120, slip: 0, minDelay: 600 },
  { level: 5, name: 'Clube', rating: '~1200', depth: 5, multiPv: 10, noise: 100, slip: 0, minDelay: 700 },
  { level: 6, name: 'Intermediário', rating: '~1400', depth: 6, multiPv: 8, noise: 80, slip: 0, minDelay: 700 },
  { level: 7, name: 'Avançado', rating: '~1700', depth: 7, multiPv: 6, noise: 55, slip: 0, minDelay: 800 },
  { level: 8, name: 'Força máxima', rating: '2500+', depth: 15, multiPv: 1, noise: 0, slip: 0, minDelay: 800 },
];

export function botLevel(n: number): BotLevel {
  return BOT_LEVELS[Math.max(1, Math.min(8, Math.round(n))) - 1];
}

/** Perder mais que isto (centipeões) ao entregar material é dar de graça, e não sacrificar. */
const FREE_LOSS = 120;

/** Nota em centipeões para quem joga; mates valem mais que qualquer vantagem. */
function cpFor(score: Score, white: boolean): number {
  const v = white ? score.value : -score.value;
  if (score.type === 'mate') return v > 0 ? 3000 - v * 20 : -3000 - v * 20;
  return Math.max(-1500, Math.min(1500, v));
}

/** Número com distribuição normal (Box-Muller). */
function gauss(rng: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

/**
 * Escolhe o lance do computador.
 * `rng` é injetável para os testes serem determinísticos.
 */
export function chooseBotMove(fen: string, analysis: PositionAnalysis | null, lv: BotLevel, rng: () => number = Math.random): string | null {
  const legal = new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''));
  if (!legal.length) return null;
  const lines = (analysis?.lines ?? []).filter((l) => legal.includes(l.pv[0]));
  const engineMove = analysis?.bestmove ?? lines[0]?.pv[0];
  if (lv.noise === 0 || !lines.length) return engineMove && legal.includes(engineMove) ? engineMove : legal[Math.floor(rng() * legal.length)];

  const white = fen.split(' ')[1] === 'w';
  const moves = lines.map((l) => ({ uci: l.pv[0], cp: cpFor(l.score, white) }));
  const best = Math.max(...moves.map((m) => m.cp));
  const slip = rng() < lv.slip;
  // Do mais bem visto para o pior: o primeiro que não entrega peça é jogado
  const seen = moves.map((m) => ({ ...m, seen: m.cp + gauss(rng) * lv.noise * (slip ? 2 : 1) })).sort((a, b) => b.seen - a.seen);
  const pick = slip ? seen[0] : seen.find((m) => best - m.cp < FREE_LOSS || materialRisk(fen, m.uci).net > -GIVE_UP);
  return (pick ?? seen[0]).uci;
}
