export type Site = 'chesscom' | 'lichess';

export interface OnlineGame {
  /** Identificador estável: importar a mesma partida de novo não cria outra. */
  id: string;
  pgn: string;
  white: string;
  black: string;
  /** Lado do usuário pesquisado. */
  side: 'w' | 'b';
  /** Resultado para o usuário. */
  outcome: 'vitória' | 'derrota' | 'empate';
  playedAt: number;
  speed: string;
}

const MAX = 20;
const SPEED: Record<string, string> = {
  ultraBullet: 'ultrabullet', bullet: 'bullet', blitz: 'blitz', rapid: 'rápida', classical: 'clássica', correspondence: 'diária', daily: 'diária',
};
const sameUser = (a: string | undefined, b: string) => (a ?? '').toLowerCase() === b.toLowerCase();

async function get(url: string, accept: string): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(url, { headers: { Accept: accept } });
  } catch {
    throw new Error('Não consegui conectar. Verifique a internet e tente de novo.');
  }
  if (r.status === 404 || r.status === 410) throw new Error('Não encontrei esse usuário. Confira o nome e o site escolhido.');
  if (r.status === 429) throw new Error('O site pediu para esperar. Tente de novo em um minuto.');
  if (!r.ok) throw new Error('O site não respondeu como esperado. Tente mais tarde.');
  return r;
}

interface ChessComGame {
  uuid?: string;
  url: string;
  pgn?: string;
  rules: string;
  end_time: number;
  time_class: string;
  white: { username: string; result: string };
  black: { username: string; result: string };
}

export function fromChessCom(g: ChessComGame, user: string): OnlineGame | null {
  if (g.rules !== 'chess' || !g.pgn) return null;
  const side = sameUser(g.white.username, user) ? 'w' : 'b';
  const [mine, theirs] = side === 'w' ? [g.white.result, g.black.result] : [g.black.result, g.white.result];
  return {
    id: `chesscom-${g.url.split('/').pop()}`,
    pgn: g.pgn,
    white: g.white.username,
    black: g.black.username,
    side,
    outcome: mine === 'win' ? 'vitória' : theirs === 'win' ? 'derrota' : 'empate',
    playedAt: g.end_time * 1000,
    speed: SPEED[g.time_class] ?? g.time_class,
  };
}

interface LichessGame {
  id: string;
  variant: string;
  speed: string;
  createdAt: number;
  winner?: 'white' | 'black';
  pgn?: string;
  players: Record<'white' | 'black', { user?: { name: string }; aiLevel?: number }>;
}

export function fromLichess(g: LichessGame, user: string): OnlineGame | null {
  if (g.variant !== 'standard' || !g.pgn) return null;
  const name = (p: LichessGame['players']['white']) => p.user?.name ?? (p.aiLevel ? `Computador nível ${p.aiLevel}` : 'Anônimo');
  const side = sameUser(g.players.white.user?.name, user) ? 'w' : 'b';
  return {
    id: `lichess-${g.id}`,
    pgn: g.pgn,
    white: name(g.players.white),
    black: name(g.players.black),
    side,
    outcome: !g.winner ? 'empate' : (g.winner === 'white') === (side === 'w') ? 'vitória' : 'derrota',
    playedAt: g.createdAt,
    speed: SPEED[g.speed] ?? g.speed,
  };
}

/** Últimas partidas públicas de um usuário, da mais recente para a mais antiga. */
export async function fetchGames(site: Site, rawUser: string): Promise<OnlineGame[]> {
  const user = rawUser.trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9_-]{2,30}$/.test(user)) throw new Error('Digite só o nome de usuário, sem espaços nem links.');
  const out: OnlineGame[] = [];
  if (site === 'lichess') {
    const r = await get(`https://lichess.org/api/games/user/${user}?max=${MAX}&pgnInJson=true`, 'application/x-ndjson');
    for (const line of (await r.text()).split('\n')) {
      const g = line.trim() && fromLichess(JSON.parse(line) as LichessGame, user);
      if (g) out.push(g);
    }
  } else {
    const r = await get(`https://api.chess.com/pub/player/${user.toLowerCase()}/games/archives`, 'application/json');
    const { archives } = (await r.json()) as { archives: string[] };
    // Um arquivo por mês: volta no tempo até juntar partidas suficientes
    for (const url of archives.slice(-6).reverse()) {
      if (!url.startsWith('https://api.chess.com/')) continue;
      const { games } = (await (await get(url, 'application/json')).json()) as { games: ChessComGame[] };
      for (const g of games.reverse()) {
        const x = fromChessCom(g, user);
        if (x && out.length < MAX) out.push(x);
      }
      if (out.length >= MAX) break;
    }
  }
  return out.sort((a, b) => b.playedAt - a.playedAt);
}
