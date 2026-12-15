import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchGames, fromChessCom, fromLichess } from './onlineGames';
import { toSavedGame } from '../store/importOnline';

const cc = {
  url: 'https://www.chess.com/game/live/123', rules: 'chess', end_time: 1_765_000_000, time_class: 'rapid',
  pgn: '[White "Ana"]\n[Black "Eu"]\n[Result "0-1"]\n\n1. f3 {[%clk 0:09:58]} 1... e5 {[%clk 0:09:59]} 2. g4 {[%clk 0:09:50]} 2... Qh4# {[%clk 0:09:57]} 0-1',
  white: { username: 'Ana', result: 'checkmated' }, black: { username: 'Eu', result: 'win' },
};
const li = { id: 'abc', variant: 'standard', speed: 'blitz', createdAt: 5, winner: 'white' as const, pgn: '1. e4 e5 1-0', players: { white: { aiLevel: 3 }, black: { user: { name: 'Eu' } } } };

afterEach(() => vi.unstubAllGlobals());

describe('partidas dos sites', () => {
  it('Chess.com: lado, resultado e lances com relógio nos comentários', () => {
    const g = fromChessCom(cc, 'eu')!;
    expect(g).toMatchObject({ id: 'chesscom-123', side: 'b', outcome: 'vitória', speed: 'rápida' });
    expect(toSavedGame(g)).toMatchObject({ id: 'chesscom-123', sans: ['f3', 'e5', 'g4', 'Qh4#'], orientation: 'black', result: '0-1', mode: 'pgn' });
    expect(fromChessCom({ ...cc, rules: 'bughouse' }, 'eu')).toBeNull();
    expect(fromChessCom({ ...cc, white: { username: 'Ana', result: 'stalemate' }, black: { username: 'Eu', result: 'stalemate' } }, 'eu')?.outcome).toBe('empate');
  });
  it('Lichess: adversário computador e derrota', () => {
    expect(fromLichess(li, 'EU')).toMatchObject({ white: 'Computador nível 3', side: 'b', outcome: 'derrota' });
    expect(fromLichess({ ...li, variant: 'chess960' }, 'eu')).toBeNull();
  });
  it('busca os meses mais recentes primeiro', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      calls.push(url);
      const body = url.endsWith('archives')
        ? { archives: ['https://api.chess.com/a/2026/10', 'https://api.chess.com/a/2026/11'] }
        : { games: Array.from({ length: 30 }, (_, i) => ({ ...cc, url: `x/${i}`, end_time: i })) };
      return new Response(JSON.stringify(body));
    });
    const list = await fetchGames('chesscom', ' @Eu ');
    expect(calls).toEqual(['https://api.chess.com/pub/player/eu/games/archives', 'https://api.chess.com/a/2026/11']);
    expect([list.length, list[0].id]).toEqual([20, 'chesscom-29']);
  });
  it('erros em português', async () => {
    await expect(fetchGames('lichess', 'a/b')).rejects.toThrow('só o nome de usuário');
    vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
    await expect(fetchGames('lichess', 'ninguem')).rejects.toThrow('Não encontrei');
    vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('x')));
    await expect(fetchGames('lichess', 'eu')).rejects.toThrow('internet');
  });
});
