import { Chess, type Move } from 'chess.js';
import type { EngineLine, PositionAnalysis } from '../engine/types';
import { scoreToWinPercent } from '../engine/winChance';
import { positionKey } from '../engine/pv';

/**
 * Escolhe qual lance do motor RECOMENDAR a quem está aprendendo.
 *
 * Com a partida muito ganha (ou muito perdida), o motor dá quase a mesma nota a vários lances e pode
 * escolher um que entrega uma peça: para ele tanto faz, para o aluno não faz sentido. Se outra linha
 * vale praticamente o mesmo e não entrega nada, recomendamos essa.
 */
const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
/** Diferença de chance de vitória (pontos percentuais) que tratamos como "praticamente igual". */
const SAME_WIN = 3;
/** Com a partida decidida (para qualquer lado), a folga é um pouco maior. */
const SAME_WIN_DECIDED = 5;
/** A partir de quantos pontos dizemos que o lance entrega material. */
export const GIVE_UP = 2;
/** Mate até este número de lances é um plano que dá para seguir: nunca é trocado. */
const SHORT_MATE = 5;

const worth = (m: Move) => VAL[m.captured ?? 'k'] + (m.promotion ? VAL[m.promotion] - 1 : 0);

/** Pontos que quem joga ganha capturando em `square`, se os dois lados trocarem bem (só lances legais). */
function exchange(c: Chess, square: string): number {
  const takes = c.moves({ verbose: true }).filter((m) => m.captured && m.to === square);
  if (!takes.length) return 0;
  const m = takes.reduce((a, b) => (VAL[b.piece] < VAL[a.piece] ? b : a));
  c.move(m);
  const gain = worth(m) - exchange(c, square);
  c.undo();
  return Math.max(0, gain);
}

export interface MaterialRisk {
  /** Saldo imediato: o que o lance captura menos o que o adversário pode capturar em seguida. */
  net: number;
  /** Casa onde o adversário ganha mais material. */
  square: string | null;
}

/** Saldo de material do lance, contando a melhor captura que o adversário tem como resposta. */
export function materialRisk(fen: string, uci: string): MaterialRisk {
  const c = new Chess(fen);
  let m: Move;
  try {
    m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return { net: 0, square: null };
  }
  let worst = 0;
  let square: string | null = null;
  for (const s of new Set(c.moves({ verbose: true }).filter((x) => x.captured).map((x) => x.to))) {
    const g = exchange(c, s);
    // No empate, aponta a peça que acabou de se mover: é a que o jogador está olhando
    if (g > worst || (g === worst && g > 0 && s === m.to)) {
      worst = g;
      square = s;
    }
  }
  return { net: worth(m) - worst, square };
}

/** Com esta chance de vitória, repetir a posição joga fora a vantagem (a repetição tripla empata). */
const AHEAD = 65;
/** Quanto aceitamos perder para sair da repetição quando estamos melhor. */
const REPEAT_COST = 15;

/** Chave da posição depois do lance ('' se o lance for inválido). */
function keyAfter(fen: string, uci: string): string {
  try {
    const c = new Chess(fen);
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return positionKey(c.fen());
  } catch {
    return '';
  }
}

/**
 * Linha recomendada: a melhor do motor, com duas exceções.
 * 1. Quem está melhor não repete uma posição que já apareceu (`seen`): o motor analisa cada posição
 *    isolada e não sabe que a partida está caminhando para o empate.
 * 2. Não entrega material quando outra linha vale praticamente o mesmo.
 */
export function adviceLine(a: PositionAnalysis | null | undefined, seen?: ReadonlySet<string>): EngineLine | null {
  if (!a?.lines[0]) return null;
  if (a.lines.length < 2) return a.lines[0];
  const white = a.fen.split(' ')[1] === 'w';
  const forMe = (l: EngineLine) => (l.score.value > 0) === white;
  const win = (l: EngineLine) => (white ? scoreToWinPercent(l.score) : 100 - scoreToWinPercent(l.score));
  const matesIn = (l: EngineLine) => (l.score.type === 'mate' && forMe(l) ? Math.abs(l.score.value) : Infinity);
  const matedIn = (l: EngineLine) => (l.score.type === 'mate' && !forMe(l) ? Math.abs(l.score.value) : Infinity);

  let lines = a.lines;
  if (seen?.size && win(lines[0]) >= AHEAD) {
    const fresh = lines.filter((l) => win(lines[0]) - win(l) <= REPEAT_COST && !seen.has(keyAfter(a.fen, l.pv[0])));
    if (fresh.length) lines = fresh;
  }

  const best = lines[0];
  if (matesIn(best) <= SHORT_MATE) return best;
  const risk = materialRisk(a.fen, best.pv[0]).net;
  if (risk > -GIVE_UP) return best;

  const margin = win(best) >= 90 || win(best) <= 10 ? SAME_WIN_DECIDED : SAME_WIN;
  let pick = best;
  let pickNet = risk;
  for (const l of lines.slice(1)) {
    if (win(best) - win(l) > margin) continue;
    // Não troca por um lance que deixa levar mate logo
    if (matedIn(l) < Math.min(4, matedIn(best))) continue;
    const net = materialRisk(a.fen, l.pv[0]).net;
    if (net >= pickNet + GIVE_UP) {
      pick = l;
      pickNet = net;
    }
  }
  return pick;
}
