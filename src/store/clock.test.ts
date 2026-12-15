import { describe, expect, it } from 'vitest';
import { formatClock, startClock, clockOf, tick, type GameClock } from './clockStore';

const c: GameClock = { minutes: 5, w: 1000, b: 300_000, flagged: null };

describe('relógio', () => {
  it('desconta só de quem está na vez e marca a queda do tempo', () => {
    expect(tick(c, 'w', 400)).toMatchObject({ w: 600, b: 300_000, flagged: null });
    expect(tick(c, 'w', 1500)).toMatchObject({ w: 0, flagged: 'w' });
  });
  it('não perde por tempo se o outro lado só tem o rei', () => {
    expect(tick(c, 'w', 1500, false)).toMatchObject({ w: 0, flagged: null });
  });
  it('formata', () => {
    expect(formatClock(300_000)).toBe('5:00');
    expect(formatClock(65_200)).toBe('1:06');
    expect(formatClock(7_250)).toBe('0:07,3');
    expect(formatClock(0)).toBe('0:00,0');
  });
  it('vale só para a partida em que começou', () => {
    startClock('a', 10);
    expect(clockOf('a')?.w).toBe(600_000);
    expect(clockOf('b')).toBeNull();
    startClock('c', 0);
    expect(clockOf('c')).toBeNull();
  });
});
