import { useMemo } from 'react';
import { useAnalysis } from '../store/analysisStore';
import { positionKey } from '../engine/pv';
import { nullMoveFen, threatFrom, type Threat } from './threats';

/**
 * Ameaça do adversário na posição (via lance nulo).
 * `enabled` = false pula o cálculo (ex.: a dica não foi pedida).
 * `checked` = o motor já analisou e dá para afirmar se há ou não ameaça.
 */
export function useThreat(fen: string, enabled = true): { threat: Threat | null; checked: boolean } {
  const nf = enabled ? nullMoveFen(fen) : null;
  const current = useAnalysis((s) => s.results[positionKey(fen)] ?? null);
  const nul = useAnalysis((s) => (nf ? (s.results[positionKey(nf)] ?? null) : null));
  // Só recalcula quando muda o lance principal ou a avaliação de forma relevante
  const curKey = current?.lines[0] ? `${current.lines[0].pv[0]}:${current.lines[0].score.type}:${Math.round(current.lines[0].score.value / 25)}` : '';
  const nulKey = nul?.lines[0] ? `${nul.lines[0].pv[0]}:${nul.lines[0].score.type}:${Math.round(nul.lines[0].score.value / 25)}:${nul.done}` : '';
  return useMemo(
    () => ({ threat: enabled ? threatFrom(fen, current, nul) : null, checked: !!nul?.done && !!current?.lines.length }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fen, curKey, nulKey, enabled],
  );
}
