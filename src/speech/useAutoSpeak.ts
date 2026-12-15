import { useEffect, useRef } from 'react';
import { useGame } from '../store/gameStore';
import { useReview } from '../coach/useReview';
import { useAnalysisHidden } from '../store/training';
import { useOpening } from '../openings/useOpening';
import { useSpeech } from './speechStore';
import { moveScript } from './spokenText';
import { speak } from './speak';
import { hideReplyFor } from '../store/suggestions';
import { useAnalysis } from '../store/analysisStore';

/**
 * "Falar ao navegar": fala o comentário curto do lance exibido (ao navegar na partida ou quando o
 * tutor termina de avaliar o seu lance contra o computador). Não fala durante treinos nem com a análise escondida.
 */
export function useAutoSpeak() {
  const autoSpeak = useSpeech((s) => s.autoSpeak);
  const narrating = useSpeech((s) => s.narrating);
  const cursor = useGame((s) => s.cursor);
  const moves = useGame((s) => s.moves);
  const mode = useGame((s) => s.mode);
  const lesson = useGame((s) => s.lesson);
  const gameId = useGame((s) => s.gameId);
  const hidden = useAnalysisHidden();
  const { reviews } = useReview();
  const { leftBookPly, current } = useOpening();
  const r = cursor > 0 ? reviews[cursor - 1] : null;
  const last = useRef('');
  const showBest = useAnalysis((s) => s.showBest);

  useEffect(() => {
    if (!autoSpeak || narrating || hidden || !r || mode === 'exercicio' || mode === 'puzzle' || lesson) return;
    const key = `${gameId}:${cursor}:${r.cls}`;
    if (key === last.current) return;
    const t = setTimeout(() => {
      last.current = key;
      void speak(
        moveScript(r, moves, {
          detail: 'curto',
          leftBook: leftBookPly === cursor - 1,
          opening: current?.pt,
          hideReply: hideReplyFor(mode, showBest, cursor, moves.length),
        }),
        {
        rate: useSpeech.getState().rate,
          voiceURI: useSpeech.getState().voiceURI,
        },
      );
    }, 300);
    return () => clearTimeout(t);
  }, [autoSpeak, narrating, hidden, r, mode, lesson, gameId, cursor, moves, leftBookPly, current, showBest]);
}
