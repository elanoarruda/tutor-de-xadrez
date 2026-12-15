import { create } from 'zustand';

type Side = 'w' | 'b';

/** Relógio de uma partida contra o computador (tempos em milissegundos). */
export interface GameClock {
  minutes: number;
  w: number;
  b: number;
  /** Lado que perdeu por tempo. */
  flagged: Side | null;
}

/** Vale só para a partida `gameId`: trocar de partida desliga o relógio sem precisar limpar nada. */
export const useClock = create<{ gameId: string; clock: GameClock | null }>(() => ({ gameId: '', clock: null }));

export function startClock(gameId: string, minutes: number) {
  const ms = minutes * 60_000;
  useClock.setState({ gameId, clock: minutes > 0 ? { minutes, w: ms, b: ms, flagged: null } : null });
}

export function clockOf(gameId: string): GameClock | null {
  const s = useClock.getState();
  return s.gameId === gameId ? s.clock : null;
}

/** Desconta o tempo de um lado. Sem peças para dar mate, o outro lado não pode vencer por tempo. */
export function tick(c: GameClock, side: Side, ms: number, opponentCanWin = true): GameClock {
  const left = Math.max(0, c[side] - ms);
  return { ...c, [side]: left, flagged: left === 0 && opponentCanWin ? side : c.flagged };
}

/** "9:05"; abaixo de 20 segundos, mostra os décimos: "0:07,3". */
export function formatClock(ms: number): string {
  if (ms < 20_000) {
    const t = Math.ceil(ms / 100);
    return `0:${String(Math.floor(t / 10)).padStart(2, '0')},${t % 10}`;
  }
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
