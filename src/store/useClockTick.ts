import { useEffect } from 'react';
import { selectFen, useGame } from './gameStore';
import { clockOf, tick, useClock } from './clockStore';
import { positionFacts } from '../coach/positionFacts';
import { useVisible } from '../lib/visibility';

const STEP = 100;

/** O outro lado só tem o rei: não há como dar mate. */
function loneKing(fen: string, side: 'w' | 'b'): boolean {
  const own = side === 'w' ? /[QRBNP]/ : /[qrbnp]/;
  return !own.test(fen.split(' ')[0]);
}

/**
 * Faz o relógio andar. Começa depois do primeiro lance das brancas e para quando o app sai da tela,
 * quando a partida acaba ou quando o computador espera você voltar ao lance atual.
 */
export function useClockTick() {
  const gameId = useGame((s) => s.gameId);
  const enabled = useClock((s) => s.gameId === gameId && s.clock !== null && s.clock.flagged === null);
  const visible = useVisible();
  useEffect(() => {
    if (!enabled || !visible) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      const g = useGame.getState();
      const clock = clockOf(g.gameId);
      if (!clock || !g.bot || g.resigned || !g.moves.length) return;
      const fen = selectFen({ ...g, cursor: g.moves.length });
      if (positionFacts(fen).gameOver) return;
      // Modo treino: enquanto o lance não é confirmado, o tempo ainda é de quem jogou
      const turn = fen.split(' ')[1] as 'w' | 'b';
      const side = g.pendingPly !== null ? (turn === 'w' ? 'b' : 'w') : turn;
      if (side === g.bot.color && g.cursor !== g.moves.length) return;
      const next = tick(clock, side, dt, !loneKing(fen, side === 'w' ? 'b' : 'w'));
      useClock.setState({ clock: next });
      if (next.flagged) g.resignSide(next.flagged);
    }, STEP);
    return () => clearInterval(t);
  }, [enabled, visible, gameId]);
}
