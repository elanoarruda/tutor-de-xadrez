import { useGame } from './gameStore';
import { useAnalysis } from './analysisStore';
import { getGame, getPref } from './persistence';

/** Volta para a última partida salva (ao sair de um treino). */
export async function restoreLastGame() {
  useAnalysis.setState({ hint: { key: '', level: 0 }, showBest: false });
  try {
    const id = await getPref('lastGameId');
    const g = id ? await getGame(id) : undefined;
    if (g && useGame.getState().loadSaved(g)) return;
  } catch {
    /* sem IndexedDB */
  }
  useGame.getState().newGame('livre');
}
