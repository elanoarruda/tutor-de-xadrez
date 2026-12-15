import { useEffect } from 'react';
import { useGame } from './gameStore';
import { useSettings } from './settings';
import { playCue, vibrate, type Cue } from '../lib/sound';
import { positionFacts } from '../coach/positionFacts';

/** Som e vibração quando um lance aparece no tabuleiro (jogado ou ao avançar na partida). */
export function useMoveFeedback() {
  useEffect(
    () =>
      useGame.subscribe((s, prev) => {
        const { sound, vibration } = useSettings.getState();
        if ((!sound && !vibration) || s.gameId !== prev.gameId) return;
        let cue: Cue | null = null;
        if (s.resigned && !prev.resigned) cue = 'fim';
        else if (s.cursor === prev.cursor + 1) {
          const m = s.moves[s.cursor - 1];
          cue = positionFacts(m.fenAfter).gameOver ? 'fim' : m.isCheck ? 'xeque' : m.captured ? 'captura' : 'lance';
        }
        if (!cue) return;
        if (sound) playCue(cue);
        if (vibration) vibrate(cue);
      }),
    [],
  );
}
