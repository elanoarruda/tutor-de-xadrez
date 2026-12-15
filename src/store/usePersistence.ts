import { useEffect } from 'react';
import { useGame, selectFen } from './gameStore';
import { useUi } from './uiStore';
import { useInstall } from '../install/installStore';
import { getGame, getPref, mergeGame, setPref, updateGame, type SavedGame } from './persistence';
import { playerColorOf } from '../coach/gameSummary';
import { RULES_VERSION } from '../coach/classify';
import { clockOf } from './clockStore';
import { gameResult } from '../lib/game';
import { gameMistakes } from '../coach/patterns';
import type { MoveReview } from '../coach/review';

/** Monta o registro da partida atual. */
export function currentSavedGame(): SavedGame {
  const s = useGame.getState();
  const fen = selectFen({ ...s, cursor: s.moves.length });
  const result = gameResult(fen, s.resigned);
  return {
    id: s.gameId,
    createdAt: s.createdAt,
    updatedAt: Date.now(),
    mode: s.mode,
    startFen: s.startFen,
    sans: s.moves.map((m) => m.san),
    headers: result !== '*' ? { ...s.headers, Result: result } : s.headers,
    bot: s.bot,
    resigned: s.resigned,
    result,
    hintsUsed: s.hintsUsed,
    hintsByLevel: s.hintsByLevel,
    orientation: s.orientation,
    clock: clockOf(s.gameId),
  };
}

/**
 * Persistência no IndexedDB:
 * - restaura preferências e a última partida ao abrir o app;
 * - salva a partida automaticamente (com atraso de 600 ms) a cada mudança.
 */
export function usePersistence() {
  useEffect(() => {
    let alive = true;
    // App instalado: pede ao navegador para não apagar os dados quando faltar espaço
    if (useInstall.getState().installed) void navigator.storage?.persist?.().catch(() => {});
    (async () => {
      try {
        const [theme, training, lastId] = await Promise.all([getPref('theme'), getPref('training'), getPref('lastGameId')]);
        if (!alive) return;
        if (theme) useUi.getState().setTheme(theme);
        if (training !== undefined) useUi.getState().setTraining(training);
        // Só restaura se o usuário ainda não começou outra coisa
        if (lastId && useGame.getState().moves.length === 0) {
          const g = await getGame(lastId);
          if (g && alive && useGame.getState().moves.length === 0) useGame.getState().loadSaved(g);
        }
      } catch {
        /* IndexedDB indisponível (ex.: navegação privada): segue sem salvar */
      }
    })();

    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubGame = useGame.subscribe((s, prev) => {
      if (s.moves === prev.moves && s.hintsUsed === prev.hintsUsed && s.resigned === prev.resigned && s.headers === prev.headers && s.orientation === prev.orientation && s.gameId === prev.gameId)
        return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const st = useGame.getState();
        if (st.mode === 'exercicio' || st.mode === 'puzzle' || st.lesson) return;
        const g = currentSavedGame();
        if (g.sans.length === 0) return;
        mergeGame(g)
          .then(() => setPref('lastGameId', g.id))
          .catch(() => {});
      }, 600);
    });
    const unsubUi = useUi.subscribe((s, prev) => {
      if (s.theme !== prev.theme) setPref('theme', s.theme).catch(() => {});
      if (s.training !== prev.training) setPref('training', s.training).catch(() => {});
    });
    return () => {
      alive = false;
      unsubGame();
      unsubUi();
      if (timer) clearTimeout(timer);
    };
  }, []);
}

/** Quando a revisão termina, grava a precisão e os erros do jogador (com tema) na partida salva. */
export function useSaveReviewSummary(complete: boolean, accuracy: { w: number | null; b: number | null }, reviews: (MoveReview | null)[]) {
  const gameId = useGame((s) => s.gameId);
  const mode = useGame((s) => s.mode);
  const moves = useGame((s) => s.moves);
  const bot = useGame((s) => s.bot);
  const orientation = useGame((s) => s.orientation);
  const lesson = useGame((s) => s.lesson);
  useEffect(() => {
    if (mode === 'exercicio' || mode === 'puzzle' || lesson || !complete || moves.length === 0) return;
    const playerColor = playerColorOf({ bot, orientation });
    const t = setTimeout(() => {
      const mistakes = gameMistakes(moves, reviews, playerColor);
      updateGame(gameId, { accuracy: { w: accuracy.w, b: accuracy.b }, playerColor, mistakes, rules: RULES_VERSION }).catch(() => {});
    }, 4000);
    return () => clearTimeout(t);
  }, [complete, accuracy.w, accuracy.b, reviews, gameId, mode, moves, bot, orientation, lesson]);
}
