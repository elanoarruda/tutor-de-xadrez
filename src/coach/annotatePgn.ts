import type { GameData } from '../lib/game';
import type { MoveReview } from './review';
import { CLASS_INFO, isMistake } from './classify';
import { explainMistake } from './explainMistake';

function pgnEval(r: MoveReview): string | null {
  const s = r.after?.lines[0]?.score;
  if (!s) return null;
  return s.type === 'mate' ? `#${s.value}` : (s.value / 100).toFixed(2);
}

const clean = (t: string) => t.replace(/[{}]/g, '');

/** PGN anotado: NAGs (?!, ?, ??), avaliação [%eval] e comentários em português nos erros. */
export function annotatedPgn(game: GameData, reviews: (MoveReview | null)[], result = '*'): string {
  const headers: Record<string, string> = { ...game.headers, Annotator: 'Tutor de Xadrez' };
  headers.Result = result !== '*' ? result : (headers.Result ?? result);
  if (game.startFen !== 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') {
    headers.SetUp = '1';
    headers.FEN = game.startFen;
  }
  const head = Object.entries(headers)
    .map(([k, v]) => `[${k} "${v.replace(/"/g, '\\"')}"]`)
    .join('\n');

  const parts: string[] = [];
  let needNumber = true;
  game.moves.forEach((m, i) => {
    const r = reviews[i];
    if (m.color === 'w') parts.push(`${m.moveNumber}.`);
    else if (needNumber) parts.push(`${m.moveNumber}...`);
    needNumber = false;
    parts.push(m.san + (r ? CLASS_INFO[r.cls].nag : ''));
    const comment: string[] = [];
    const ev = r && pgnEval(r);
    if (ev) comment.push(`[%eval ${ev}]`);
    if (r && isMistake(r.cls)) {
      const e = explainMistake(r, game.moves);
      comment.push(clean(`${CLASS_INFO[r.cls].label}. ${e.why}`));
      if (e.better) comment.push(clean(`Melhor era ${e.better.san} (${e.better.score}).`));
    } else if (r?.cls === 'livro') {
      comment.push('Lance de livro.');
    }
    if (comment.length) {
      parts.push(`{ ${comment.join(' ')} }`);
      needNumber = m.color === 'w'; // depois de comentário, o lance das pretas precisa de "N..."
    }
  });
  parts.push(headers.Result);
  return `${head}\n\n${parts.join(' ')}\n`;
}

