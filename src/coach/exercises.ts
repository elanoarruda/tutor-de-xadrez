import type { EngineLine, PositionAnalysis } from '../engine/types';
import type { PlyRecord } from '../lib/game';
import { moveLabel } from '../lib/game';
import { sanPt } from '../lib/notation';
import { scoreToWinPercent } from '../engine/winChance';
import { classifyMove, isSerious, winLoss, type MoveClass } from './classify';
import { explainMistake } from './explainMistake';
import { moveText } from './describe';
import { tryMove } from '../lib/game';
import type { MoveReview } from './review';
import type { MistakeTheme } from './themes';

/** Exercício criado a partir de um erro do jogador numa partida salva. */
export interface Exercise {
  /** gameId + índice do lance */
  id: string;
  gameId: string;
  ply: number;
  color: 'w' | 'b';
  /** Posição antes do erro (vez do jogador). */
  fen: string;
  /** Contexto para o enunciado (ex.: "Contra o computador (nível 3) · 14/12/2026"). */
  context: string;
  /** Lance errado que foi jogado. */
  played: string;
  playedLabel: string;
  cls: MoveClass;
  loss: number;
  /** Linhas do motor na posição (melhor lance + alternativas). */
  lines: EngineLine[];
  /** Lances aceitos de imediato (melhor + alternativas próximas). */
  accepted: string[];
  bestText: string;
  /** Por que o lance jogado foi ruim, e o princípio. */
  mistakeWhy: string;
  principle: string;
  /** Tipo do erro (exercícios antigos podem não ter). */
  theme?: MistakeTheme;
  /** 'erro' (padrão): um erro da partida; 'abertura': continuar a teoria onde você saiu dela. */
  kind?: 'erro' | 'abertura';
  /** Treino de abertura: lances até a posição (PT) e nome da abertura. */
  line?: string;
  opening?: string;
  createdAt: number;
  // Repetição espaçada (caixas de Leitner)
  box: number;
  due: number;
  attempts: number;
  successes: number;
  lastResult?: AttemptResult;
}

export type AttemptResult = 'acertou' | 'com-dica' | 'errou';

/** Alternativa aceita se perder menos que isto (pontos de chance de vitória) em relação ao melhor lance. */
export const ACCEPT_MARGIN = 5;
/** Um lance avaliado ao vivo é aceito se não for um erro (queda < 10%, o limite da imprecisão). */
export const PASS_LOSS = 10;

const moverWin = (whiteWin: number, color: 'w' | 'b') => (color === 'w' ? whiteWin : 100 - whiteWin);

/** Cria os exercícios dos erros e capivaradas do jogador (`playerColor`) numa partida revisada. */
export function buildExercises(
  gameId: string,
  context: string,
  moves: PlyRecord[],
  reviews: (MoveReview | null)[],
  playerColor: 'w' | 'b',
  now = Date.now(),
): Exercise[] {
  const out: Exercise[] = [];
  reviews.forEach((r, i) => {
    if (!r || r.move.color !== playerColor) return;
    if (!isSerious(r.cls)) return;
    const lines = r.before?.lines ?? [];
    if (!lines.length) return;
    const bestWin = moverWin(scoreToWinPercent(lines[0].score), playerColor);
    const accepted = lines
      .filter((l) => bestWin - moverWin(scoreToWinPercent(l.score), playerColor) < ACCEPT_MARGIN)
      .map((l) => l.pv[0])
      .filter((u) => u !== r.move.uci);
    if (!accepted.length) return;
    const e = explainMistake(r, moves);
    out.push({
      id: `${gameId}:${i}`,
      gameId,
      ply: i,
      color: playerColor,
      fen: r.move.fenBefore,
      context,
      played: r.move.uci,
      playedLabel: moveLabel({ ...r.move, san: sanPt(r.move.san) }),
      cls: r.cls,
      loss: r.loss,
      lines: lines.map((l) => ({ ...l })),
      accepted,
      bestText: moveText(r.move.fenBefore, lines[0].pv[0]),
      mistakeWhy: e.why,
      principle: e.principle,
      theme: e.theme,
      createdAt: now,
      box: 0,
      due: now,
      attempts: 0,
      successes: 0,
    });
  });
  return out;
}

export interface Grade {
  correct: boolean;
  /** Lance igual ao melhor (ou alternativa listada). */
  exact: boolean;
  /** Queda de chance de vitória em relação ao melhor lance (quando avaliado). */
  loss: number | null;
  /** Repetiu o mesmo erro da partida. */
  sameMistake: boolean;
  /** Revisão do lance tentado (para explicar o erro), quando houver avaliação. */
  review?: MoveReview;
  /** Treino de abertura: lance bom, mas fora da teoria. */
  offBook?: boolean;
}

/** Correção imediata, sem motor: aceito, mesmo erro, ou "precisa avaliar". */
export function quickGrade(ex: Exercise, uci: string): Grade | null {
  if (ex.accepted.includes(uci)) return { correct: true, exact: true, loss: 0, sameMistake: false };
  if (uci === ex.played) return { correct: false, exact: false, loss: ex.loss, sameMistake: true };
  return null;
}

/** Correção com a avaliação do motor da posição depois do lance tentado. */
export function gradeWithAnalysis(
  ex: Exercise,
  uci: string,
  after: PositionAnalysis | null,
  terminalWhiteWin?: number,
  /** Análise da posição do exercício (para treinos sem linhas guardadas, como os de abertura). */
  beforeAnalysis?: PositionAnalysis | null,
): Grade | null {
  const quick = quickGrade(ex, uci);
  if (quick) return quick;
  const lines = ex.lines.length ? ex.lines : (beforeAnalysis?.lines ?? []);
  if (!lines.length) return null;
  const afterWin = terminalWhiteWin ?? (after?.lines[0] ? scoreToWinPercent(after.lines[0].score) : null);
  if (afterWin === null) return null;
  const beforeWin = scoreToWinPercent(lines[0].score);
  const loss = winLoss(beforeWin, afterWin, ex.color);
  const rec = tryMove(ex.fen, uci);
  const review: MoveReview | undefined = rec
    ? {
        ply: ex.ply + 1,
        move: rec,
        winBefore: beforeWin,
        winAfter: afterWin,
        loss,
        cls: classifyMove({ winBefore: beforeWin, winAfter: afterWin, color: ex.color, playedUci: uci, bestUci: lines[0].pv[0] }),
        bestUci: lines[0].pv[0],
        before: { fen: ex.fen, depth: lines[0].depth, done: true, lines },
        after,
      }
    : undefined;
  return { correct: loss < PASS_LOSS, exact: false, loss, sameMistake: false, review, offBook: ex.kind === 'abertura' };
}

/** Intervalos das caixas de Leitner (ms): 10 min, 1, 3, 7, 21, 60 dias. */
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
export const BOX_INTERVALS = [10 * MIN, DAY, 3 * DAY, 7 * DAY, 21 * DAY, 60 * DAY];

/** Agenda a próxima revisão conforme o resultado da PRIMEIRA tentativa. */
export function schedule(ex: Exercise, result: AttemptResult, now = Date.now()): Exercise {
  let box = ex.box;
  let due: number;
  if (result === 'acertou') {
    box = Math.min(box + 1, BOX_INTERVALS.length - 1);
    due = now + BOX_INTERVALS[box];
  } else if (result === 'com-dica') {
    due = now + BOX_INTERVALS[1];
  } else {
    box = 0;
    due = now + BOX_INTERVALS[0];
  }
  return {
    ...ex,
    box,
    due,
    attempts: ex.attempts + 1,
    successes: ex.successes + (result === 'errou' ? 0 : 1),
    lastResult: result,
  };
}

/** Fila da sessão: vencidos primeiro (mais atrasados e caixas menores), no máximo `limit`. */
export function sessionQueue(all: Exercise[], now = Date.now(), limit = 10): Exercise[] {
  return all
    .filter((e) => e.due <= now)
    .sort((a, b) => a.box - b.box || a.due - b.due)
    .slice(0, limit);
}

/** Resultado da tentativa a partir do acerto e do nível de dica usado (3 = viu a solução). */
export function attemptResult(correct: boolean, hintLevel: number, offBook = false): AttemptResult {
  if (!correct || hintLevel >= 3) return 'errou';
  return hintLevel > 0 || offBook ? 'com-dica' : 'acertou';
}
