import { botLevel } from '../engine/bot';
import type { PlyRecord } from '../lib/game';
import type { SavedGame } from '../store/persistence';
import { buildOpeningDrill } from '../openings/drills';
import type { OpeningDb } from '../openings/lookup';
import { buildExercises, type Exercise } from './exercises';
import type { MoveReview } from './review';

type Side = 'w' | 'b';

/** Lado do jogador: contra o computador, a cor dele; nos outros modos, o lado de baixo do tabuleiro. */
export function playerColorOf(s: { bot: { color: Side } | null; orientation: 'white' | 'black' }): Side {
  if (s.bot) return s.bot.color === 'w' ? 'b' : 'w';
  return s.orientation === 'white' ? 'w' : 'b';
}

/** Lado do jogador numa partida salva. Partidas antigas não guardavam a orientação: vale a cor da última revisão. */
export function savedPlayerColor(g: Pick<SavedGame, 'bot' | 'orientation' | 'playerColor'>): Side {
  return playerColorOf({ bot: g.bot, orientation: g.orientation ?? (g.playerColor === 'b' ? 'black' : 'white') });
}

const MODE_LABEL: Partial<Record<SavedGame['mode'], string>> = { livre: 'Tabuleiro livre', pgn: 'Partida importada' };

/** Exercícios de uma partida revisada: erros do jogador e, se foi ele quem saiu da teoria, o treino de abertura. */
export function gameExercises(
  g: Pick<SavedGame, 'id' | 'mode' | 'bot' | 'headers' | 'createdAt' | 'startFen'>,
  moves: PlyRecord[],
  reviews: (MoveReview | null)[],
  player: Side,
  db: OpeningDb | null,
): Exercise[] {
  const who = g.bot
    ? `Contra o computador (nível ${g.bot.level} · ${botLevel(g.bot.level).name})`
    : g.headers.White || g.headers.Black
      ? `${g.headers.White ?? '?'} × ${g.headers.Black ?? '?'}`
      : (MODE_LABEL[g.mode] ?? '');
  const context = `${who} · ${new Date(g.createdAt).toLocaleDateString('pt-BR')}`;
  const list = buildExercises(g.id, context, moves, reviews, player);
  const drill = db ? buildOpeningDrill(db, g.id, context, g.startFen, moves, player) : null;
  if (drill) list.push(drill);
  return list;
}
