import { Chess, DEFAULT_POSITION, type Square } from 'chess.js';

export type Color = 'w' | 'b';

/** Um meio-lance (ply) já jogado, com tudo que precisamos para análise e exibição. */
export interface PlyRecord {
  san: string;
  uci: string;
  from: Square;
  to: Square;
  promotion?: string;
  color: Color;
  /** Número do lance completo (1. e4 e5 → ambos têm moveNumber 1). */
  moveNumber: number;
  fenBefore: string;
  fenAfter: string;
  captured?: string;
  isCheck: boolean;
}

export interface GameData {
  startFen: string;
  moves: PlyRecord[];
  headers: Record<string, string>;
}

export const START_FEN = DEFAULT_POSITION;

/** Monta o registro de um lance a partir de uma instância chess.js já posicionada. */
function applyMove(
  chess: Chess,
  move: string | { from: string; to: string; promotion?: string },
): PlyRecord | null {
  const fenBefore = chess.fen();
  const moveNumber = Number(fenBefore.split(' ')[5]);
  let m;
  try {
    m = chess.move(move);
  } catch {
    return null;
  }
  return {
    san: m.san,
    uci: m.from + m.to + (m.promotion ?? ''),
    from: m.from,
    to: m.to,
    promotion: m.promotion,
    color: m.color,
    moveNumber,
    fenBefore,
    fenAfter: chess.fen(),
    captured: m.captured,
    isCheck: chess.inCheck(),
  };
}

/**
 * Tenta jogar um lance a partir da FEN dada.
 * Aceita SAN ("Nf3"), UCI ("g1f3") ou objeto {from,to,promotion}.
 */
export function tryMove(
  fen: string,
  move: string | { from: string; to: string; promotion?: string },
): PlyRecord | null {
  const chess = new Chess(fen);
  if (typeof move === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)) {
    return applyMove(chess, { from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] });
  }
  return applyMove(chess, move);
}

/** Limpa artefatos comuns de PGNs copiados (Chess.com, Lichess, apps de celular). */
export function normalizePgn(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/^﻿/, '')
    // Chess.com às vezes exporta "1... e5" depois de comentários; chess.js aceita, mas espaços estranhos não.
    .replace(/ /g, ' ')
    .trim();
}

export class PgnError extends Error {}

/** Converte um PGN em dados de partida. Lança PgnError com mensagem em português. */
export function parsePgn(text: string): GameData {
  const pgn = normalizePgn(text);
  if (!pgn) throw new PgnError('Cole um PGN para importar.');
  const loader = new Chess();
  try {
    loader.loadPgn(pgn);
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    throw new PgnError(`Não consegui ler esse PGN. Verifique se ele está completo. (${detail})`);
  }
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(loader.getHeaders())) if (v != null && v !== '' && v !== '?' && v !== '????.??.??') headers[k] = v;

  const history = loader.history({ verbose: true });
  const startFen = history.length ? history[0].before : loader.fen();
  if (history.length === 0 && !headers.FEN) {
    throw new PgnError('O PGN não contém nenhum lance.');
  }

  const replay = new Chess(startFen);
  const moves: PlyRecord[] = [];
  for (const h of history) {
    const rec = applyMove(replay, { from: h.from, to: h.to, promotion: h.promotion });
    if (!rec) throw new PgnError(`Lance inválido no PGN: ${h.san}`);
    moves.push(rec);
  }
  return { startFen, moves, headers };
}

/** Rótulo de lance para exibição: "12." para brancas, "12..." para pretas. */
export function moveLabel(p: Pick<PlyRecord, 'moveNumber' | 'color' | 'san'>): string {
  return `${p.moveNumber}${p.color === 'w' ? '.' : '...'} ${p.san}`;
}

/** Gera PGN simples (sem anotações) a partir dos dados. */
export function toPgn(game: GameData, result = '*'): string {
  const headers = { ...game.headers };
  if (game.startFen !== START_FEN) {
    headers.SetUp = '1';
    headers.FEN = game.startFen;
  }
  headers.Result = headers.Result ?? result;
  const head = Object.entries(headers)
    .map(([k, v]) => `[${k} "${v.replace(/"/g, '\\"')}"]`)
    .join('\n');
  const parts: string[] = [];
  game.moves.forEach((m, i) => {
    if (m.color === 'w') parts.push(`${m.moveNumber}.`);
    else if (i === 0) parts.push(`${m.moveNumber}...`);
    parts.push(m.san);
  });
  parts.push(headers.Result);
  return (head ? head + '\n\n' : '') + parts.join(' ');
}

/** Estado final da posição, em português. */
export function gameStatus(fen: string): string | null {
  const c = new Chess(fen);
  if (c.isCheckmate()) return c.turn() === 'w' ? 'Xeque-mate — vitória das pretas' : 'Xeque-mate — vitória das brancas';
  if (c.isStalemate()) return 'Empate por afogamento';
  if (c.isInsufficientMaterial()) return 'Empate por material insuficiente';
  if (c.isDraw()) return 'Empate (regra dos 50 lances)';
  return null;
}

/** Resultado em formato PGN: "1-0", "0-1", "1/2-1/2" ou "*" (em andamento). */
export function gameResult(fen: string, resigned: 'w' | 'b' | null = null): string {
  if (resigned) return resigned === 'w' ? '0-1' : '1-0';
  const c = new Chess(fen);
  if (c.isCheckmate()) return c.turn() === 'w' ? '0-1' : '1-0';
  if (c.isDraw() || c.isStalemate() || c.isInsufficientMaterial()) return '1/2-1/2';
  return '*';
}

/** Reconstrói os lances a partir da lista em SAN. Retorna null se algum não for válido. */
export function movesFromSans(startFen: string, sans: string[]): PlyRecord[] | null {
  const moves: PlyRecord[] = [];
  let fen = startFen;
  for (const san of sans) {
    const rec = tryMove(fen, san);
    if (!rec) return null;
    moves.push(rec);
    fen = rec.fenAfter;
  }
  return moves;
}

/** PGN de uma partida guardada só com a lista de lances (SAN). Retorna null se algum lance não for válido. */
export function pgnFromSans(startFen: string, sans: string[], headers: Record<string, string>, result = '*'): string | null {
  const moves = movesFromSans(startFen, sans);
  if (!moves) return null;
  return toPgn({ startFen, moves, headers: { ...headers, Result: headers.Result ?? result } }, result);
}
