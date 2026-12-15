import { useEffect } from 'react';
import { useGame } from '../store/gameStore';
import { syncGameExercises } from '../store/persistence';
import type { MoveReview } from './review';
import { useOpeningDb } from '../openings/useOpening';
import { gameExercises, playerColorOf } from './gameSummary';

/**
 * Quando a revisão da partida termina, transforma os erros do jogador em exercícios.
 * Espera alguns segundos para incluir o refinamento (profundidade 18) dos momentos críticos.
 */
export function useCollectExercises(reviews: (MoveReview | null)[], complete: boolean) {
  const gameId = useGame((s) => s.gameId);
  const mode = useGame((s) => s.mode);
  const moves = useGame((s) => s.moves);
  const bot = useGame((s) => s.bot);
  const orientation = useGame((s) => s.orientation);
  const headers = useGame((s) => s.headers);
  const createdAt = useGame((s) => s.createdAt);
  const startFen = useGame((s) => s.startFen);
  const lesson = useGame((s) => s.lesson);
  const db = useOpeningDb((s) => s.db);

  useEffect(() => {
    if (!complete || mode === 'exercicio' || mode === 'puzzle' || lesson || moves.length < 2) return;
    const t = setTimeout(() => {
      const game = { id: gameId, mode, bot, headers, createdAt, startFen };
      syncGameExercises(gameId, gameExercises(game, moves, reviews, playerColorOf({ bot, orientation }), db)).catch(() => {});
    }, 4000);
    return () => clearTimeout(t);
  }, [complete, reviews, gameId, mode, moves, bot, orientation, headers, createdAt, startFen, lesson, db]);
}
