import { Chess } from 'chess.js';
import type { PlyRecord } from '../lib/game';
import { moveLabel } from '../lib/game';
import { linePt, sanPt } from '../lib/notation';
import { formatPv, positionKey } from '../engine/pv';
import { moveText } from '../coach/describe';
import type { Exercise } from '../coach/exercises';
import { identifyOpening, type OpeningDb } from './lookup';

/** Até que lance (meio-lance) consideramos treino de abertura. */
const MAX_PLY = 24;

/**
 * Treino de abertura a partir de uma partida: se o JOGADOR foi quem saiu da teoria,
 * a posição de saída vira um exercício cujas respostas certas são os lances da base de aberturas.
 */
export function buildOpeningDrill(
  db: OpeningDb,
  gameId: string,
  context: string,
  startFen: string,
  moves: PlyRecord[],
  player: 'w' | 'b',
  now = Date.now(),
): Exercise | null {
  const st = identifyOpening(db, startFen, moves);
  const i = st.leftBookPly;
  if (i === null || i > MAX_PLY || moves[i].color !== player) return null;
  const m = moves[i];
  const c = new Chess(m.fenBefore);
  const book = c
    .moves({ verbose: true })
    .map((mv) => ({ uci: mv.from + mv.to + (mv.promotion ?? ''), san: mv.san, idx: db.pos[positionKey(mv.after)] }))
    .filter((x) => x.idx !== undefined)
    // Primeiro os que levam a posições com nome (linhas principais)
    .sort((a, b) => Number(b.idx! >= 0) - Number(a.idx! >= 0));
  if (!book.length) return null;
  const opening = identifyOpening(db, startFen, moves, i).current;
  const name = opening?.pt ?? 'abertura';
  const line = linePt(formatPv(startFen, moves.slice(0, i).map((x) => x.san)));
  const others = book.slice(1, 4).map((b) => sanPt(b.san));
  return {
    id: `${gameId}:abertura`,
    gameId,
    ply: i,
    color: player,
    fen: m.fenBefore,
    context,
    played: m.uci,
    playedLabel: moveLabel({ ...m, san: sanPt(m.san) }),
    cls: 'livro',
    loss: 0,
    lines: [],
    accepted: book.map((b) => b.uci),
    bestText: moveText(m.fenBefore, book[0].uci),
    mistakeWhy: `Aqui você saiu da teoria da ${name} com ${moveLabel({ ...m, san: sanPt(m.san) })}. A teoria continua com ${sanPt(book[0].san)}${
      others.length ? ` (ou ${others.join(', ')})` : ''
    }.`,
    principle: 'Conhecer a linha principal da sua abertura evita armadilhas e leva a posições que você já entende.',
    theme: 'abertura',
    kind: 'abertura',
    line,
    opening: name,
    createdAt: now,
    box: 0,
    due: now,
    attempts: 0,
    successes: 0,
  };
}

export interface OpeningSummary {
  opening: string;
  drills: number;
  due: number;
  /** Lance médio (número do lance, não meio-lance) em que você sai da teoria. */
  avgMove: number;
}

/** "Onde você costuma sair da teoria": agrupa os treinos de abertura por nome. */
export function summarizeOpeningDrills(drills: Exercise[], now = Date.now()): OpeningSummary[] {
  const map = new Map<string, Exercise[]>();
  for (const d of drills) if (d.kind === 'abertura') map.set(d.opening ?? '?', [...(map.get(d.opening ?? '?') ?? []), d]);
  return [...map.entries()]
    .map(([opening, ds]) => ({
      opening,
      drills: ds.length,
      due: ds.filter((d) => d.due <= now).length,
      avgMove: ds.reduce((s, d) => s + Math.floor(d.ply / 2) + 1, 0) / ds.length,
    }))
    .sort((a, b) => b.drills - a.drills);
}
