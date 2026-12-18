import { useEffect } from "react";
import { useGame } from "./gameStore";
import { useSettings } from "./settings";
import { playCue, vibrate, type Cue } from "../lib/sound";
import { positionFacts } from "../coach/positionFacts";

/** Som e vibração quando um lance aparece no tabuleiro (jogado ou ao avançar na partida). */
export function useMoveFeedback() {
  useEffect(
    () =>
      useGame.subscribe((s, prev) => {
        const { sound, vibration, soundStyle } = useSettings.getState();
        if ((!sound && !vibration) || s.gameId !== prev.gameId) return;
        let cue: Cue | null = null;
        if (s.resigned && !prev.resigned) cue = "fim";
        else if (s.cursor === prev.cursor + 1) {
          const m = s.moves[s.cursor - 1];
          cue = m.san.endsWith("#")
            ? "mate"
            : positionFacts(m.fenAfter).gameOver
              ? "fim"
              : m.isCheck
                ? "xeque"
                : m.uci[4]
                  ? "promocao"
                  : m.captured
                    ? "captura"
                    : m.san.startsWith("O-O")
                      ? "roque"
                      : "lance";
        }
        if (!cue) return;
        if (sound) playCue(cue, soundStyle);
        if (vibration) vibrate(cue);
      }),
    [],
  );
}
