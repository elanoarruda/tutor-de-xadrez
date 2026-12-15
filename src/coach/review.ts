import { Chess } from 'chess.js';
import type { PlyRecord } from '../lib/game';
import type { PositionAnalysis, Score } from '../engine/types';
import { scoreToWinPercent } from '../engine/winChance';
import { classifyMove, winLoss, type MoveClass } from './classify';
import { nullMoveFen, threatFrom, type Threat } from './threats';
import { explainMistake } from './explainMistake';

export type AnalysisLookup = (fen: string) => PositionAnalysis | null;

export interface PositionEval {
  /** Chance de vitória das brancas (0–100). */
  win: number;
  score: Score | null;
  /** Fim de jogo (mate/empate) — não precisa de motor. */
  terminal: boolean;
}

/** Avaliação de uma posição: usa o motor, ou o resultado se a partida acabou. */
export function evalPosition(fen: string, lookup: AnalysisLookup): PositionEval | null {
  const c = new Chess(fen);
  if (c.isCheckmate()) {
    const whiteWins = c.turn() === 'b';
    return { win: whiteWins ? 100 : 0, score: { type: 'mate', value: whiteWins ? 0 : -0 }, terminal: true };
  }
  if (c.isDraw() || c.isStalemate()) return { win: 50, score: { type: 'cp', value: 0 }, terminal: true };
  const a = lookup(fen);
  const best = a?.lines[0];
  if (!best) return null;
  return { win: scoreToWinPercent(best.score), score: best.score, terminal: false };
}

export interface MoveReview {
  ply: number; // 1-based
  move: PlyRecord;
  winBefore: number;
  winAfter: number;
  /** Queda de chance de vitória de quem jogou. */
  loss: number;
  cls: MoveClass;
  bestUci?: string;
  /** Linhas do motor na posição ANTES do lance (alternativas). */
  before: PositionAnalysis | null;
  /** Linhas do motor na posição DEPOIS do lance (ameaça do adversário). */
  after: PositionAnalysis | null;
  /** O que o adversário já ameaçava ANTES do lance (lance nulo), se analisado. */
  threat?: Threat | null;
}

/**
 * Revisa os lances que já têm avaliação antes e depois.
 * Retorna um array alinhado com `moves` (null onde ainda falta análise).
 */
export function reviewMoves(
  startFen: string,
  moves: PlyRecord[],
  lookup: AnalysisLookup,
  /** Lance de livro? (a identificação de aberturas decide, inclusive transposições) */
  isBook: (fen: string, plyIndex: number) => boolean = () => false,
): (MoveReview | null)[] {
  const evals: (PositionEval | null)[] = [evalPosition(startFen, lookup), ...moves.map((m) => evalPosition(m.fenAfter, lookup))];
  return moves.map((move, i) => {
    const eb = evals[i];
    const ea = evals[i + 1];
    const inBook = isBook(move.fenAfter, i);
    if (!eb || !ea) return null;
    const before = lookup(move.fenBefore);
    const after = ea.terminal ? null : lookup(move.fenAfter);
    const bestUci = before?.lines[0]?.pv[0];
    const onlyMove = new Chess(move.fenBefore).moves().length === 1;
    const cls = classifyMove({
      winBefore: eb.win,
      winAfter: ea.win,
      color: move.color,
      playedUci: move.uci,
      bestUci,
      isBook: inBook,
      onlyMove,
    });
    const nf = nullMoveFen(move.fenBefore);
    const threat = nf ? threatFrom(move.fenBefore, before, lookup(nf)) : null;
    const review: MoveReview = {
      threat,
      ply: i + 1,
      move,
      winBefore: eb.win,
      winAfter: ea.win,
      loss: winLoss(eb.win, ea.win, move.color),
      cls,
      bestUci,
      before,
      after,
    };
    // Chance perdida (como o "Miss" do Chess.com): deixar de aproveitar o erro do adversário.
    // Regra estável (não depende da linha do motor depois do lance):
    //  - o lance anterior do adversário perdeu ≥ 10 pontos (abriu uma chance), e
    //  - este lance devolveu essa vantagem (perdeu ≥ 10), sem cair bem abaixo de onde você estava antes do erro dele.
    // Também conta quando havia mate ou ganho de material claro (tema "chance-perdida" da explicação).
    if (cls === 'erro' || cls === 'capivarada') {
      const mine = (w: number) => (move.color === 'w' ? w : 100 - w);
      const prevBefore = i > 0 ? evals[i - 1] : null;
      const opponentLoss = prevBefore ? winLoss(prevBefore.win, eb.win, moves[i - 1].color) : 0;
      const backToBaseline = prevBefore ? mine(ea.win) >= mine(prevBefore.win) - 5 : false;
      if ((opponentLoss >= 10 && backToBaseline) || explainMistake(review, moves.slice(0, i + 1)).theme === 'chance-perdida')
        review.cls = 'chance-perdida';
    }
    return review;
  });
}

/** Chance de vitória das brancas em cada posição (para gráfico e precisão). null onde falta análise. */
export function winSeries(startFen: string, moves: PlyRecord[], lookup: AnalysisLookup): (number | null)[] {
  return [startFen, ...moves.map((m) => m.fenAfter)].map((f) => evalPosition(f, lookup)?.win ?? null);
}
