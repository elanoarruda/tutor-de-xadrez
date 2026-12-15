import { useGame } from './gameStore';
import { useAnalysis } from './analysisStore';

/**
 * Sugestões de lance para a posição atual (seta do melhor lance, seta/aviso de ameaça do adversário)
 * só aparecem quando o jogador pede ("➡️ Ver melhor lance") — exceto na revisão de partida importada.
 * Comentários sobre lances passados ("Melhor era…") e o que o jogador pede (💡 Dica, checklist) não entram aqui.
 */
export function suggestionsAllowed(mode: string, showBest: boolean): boolean {
  return mode === 'pgn' || showBest;
}

export function useSuggestionsAllowed(): boolean {
  const mode = useGame((s) => s.mode);
  const showBest = useAnalysis((s) => s.showBest);
  return suggestionsAllowed(mode, showBest);
}

/**
 * No tabuleiro livre (você joga pelos dois lados), a explicação do ÚLTIMO lance — que o adversário
 * ainda não respondeu — não pode revelar a resposta dele, a não ser que você peça ("Ver melhor lance").
 * `ply` é 1-based (como em MoveReview).
 */
export function hideReplyFor(mode: string, showBest: boolean, ply: number, movesLength: number): boolean {
  return mode === 'livre' && !showBest && ply === movesLength;
}

export function useHideReply(ply: number): boolean {
  const mode = useGame((s) => s.mode);
  const showBest = useAnalysis((s) => s.showBest);
  const n = useGame((s) => s.moves.length);
  return hideReplyFor(mode, showBest, ply, n);
}
