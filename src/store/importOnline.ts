import { gameResult, parsePgn } from '../lib/game';
import type { OnlineGame } from '../lib/onlineGames';
import { useGame } from './gameStore';
import { getGame, saveGame, type SavedGame } from './persistence';

/** Converte a partida do site no formato do app, já com o lado certo do jogador. */
export function toSavedGame(g: OnlineGame): SavedGame {
  const { startFen, moves, headers } = parsePgn(g.pgn);
  return {
    id: g.id,
    createdAt: g.playedAt,
    updatedAt: g.playedAt,
    mode: 'pgn',
    startFen,
    sans: moves.map((m) => m.san),
    headers,
    bot: null,
    resigned: null,
    result: headers.Result ?? gameResult(moves.at(-1)?.fenAfter ?? startFen),
    hintsUsed: 0,
    hintsByLevel: [0, 0, 0],
    orientation: g.side === 'w' ? 'white' : 'black',
  };
}

/** Guarda as partidas que ainda não estão no app. Retorna quantas eram novas. */
export async function saveOnlineGames(games: OnlineGame[]): Promise<number> {
  let added = 0;
  for (const g of games) {
    if (await getGame(g.id)) continue;
    try {
      await saveGame(toSavedGame(g));
      added++;
    } catch {
      /* PGN que não conseguimos ler: pula esta partida */
    }
  }
  return added;
}

export async function openOnlineGame(g: OnlineGame): Promise<boolean> {
  const saved = (await getGame(g.id).catch(() => undefined)) ?? toSavedGame(g);
  const ok = useGame.getState().loadSaved(saved);
  if (ok) useGame.getState().first();
  return ok;
}
