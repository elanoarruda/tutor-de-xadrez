import { Chess } from 'chess.js';
import type { MistakeTheme } from '../coach/themes';

/** Puzzle da base do Lichess. `fen` é a posição ANTES do lance do adversário (moves[0]). */
export interface Puzzle {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: string[];
}

export interface PuzzleDb {
  themes: string[];
  puzzles: [string, string, string, number, number[]][];
}

export function decodeDb(db: PuzzleDb): Puzzle[] {
  return db.puzzles.map(([id, fen, moves, rating, t]) => ({ id, fen, moves: moves.split(' '), rating, themes: t.map((i) => db.themes[i]) }));
}

/** Nomes em português dos temas do Lichess usados no app. */
export const PUZZLE_THEMES_PT: Record<string, string> = {
  fork: 'Garfo',
  pin: 'Cravada',
  skewer: 'Espeto',
  discoveredAttack: 'Ataque descoberto',
  deflection: 'Desvio',
  capturingDefender: 'Capturar o defensor',
  hangingPiece: 'Peça pendurada',
  trappedPiece: 'Peça presa',
  backRankMate: 'Mate do corredor',
  mateIn1: 'Mate em 1',
  mateIn2: 'Mate em 2',
  defensiveMove: 'Defesa',
  quietMove: 'Lance tranquilo',
  endgame: 'Final',
  attraction: 'Atração',
  doubleCheck: 'Xeque duplo',
  exposedKing: 'Rei exposto',
  advancedPawn: 'Peão avançado',
  opening: 'Abertura',
};

/** Do tipo de erro do jogador para os temas de puzzle que treinam aquilo. */
export const THEME_TO_PUZZLES: Record<MistakeTheme, string[]> = {
  'ameaca-ignorada': ['defensiveMove', 'hangingPiece'],
  pendurada: ['hangingPiece'],
  garfo: ['fork'],
  cravada: ['pin'],
  espeto: ['skewer'],
  descoberto: ['discoveredAttack', 'doubleCheck'],
  desvio: ['deflection', 'attraction'],
  'mate-sofrido': ['mateIn1', 'mateIn2', 'exposedKing'],
  'mate-corredor': ['backRankMate'],
  'peca-presa': ['trappedPiece'],
  sobrecarga: ['capturingDefender', 'deflection'],
  'chance-perdida': ['hangingPiece', 'mateIn1'],
  material: ['fork', 'hangingPiece'],
  abertura: ['opening'],
  rei: ['exposedKing', 'mateIn2'],
  final: ['endgame', 'advancedPawn'],
  posicional: ['quietMove'],
};

export interface PuzzleStart {
  /** Posição depois do lance do adversário: é a vez do jogador. */
  fen: string;
  color: 'w' | 'b';
  /** Lances a partir da vez do jogador: [jogador, adversário, jogador, ...]. */
  solution: string[];
}

export function puzzleStart(p: Puzzle): PuzzleStart {
  const c = new Chess(p.fen);
  const m = p.moves[0];
  c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
  return { fen: c.fen(), color: c.turn(), solution: p.moves.slice(1) };
}

/**
 * Confere o lance do jogador no passo `step` da solução (0, 2, 4...).
 * Como no Lichess, qualquer lance que dá xeque-mate também vale.
 */
export function isPuzzleMoveCorrect(fen: string, solution: string[], step: number, uci: string): boolean {
  if (solution[step] === uci) return true;
  try {
    const c = new Chess(fen);
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return c.isCheckmate();
  } catch {
    return false;
  }
}

/** Atualização do rating de puzzle (Elo simples, K=32). score: 1 resolveu limpo, 0 falhou. */
export function updateRating(user: number, puzzle: number, score: 0 | 1, k = 32): number {
  const expected = 1 / (1 + 10 ** ((puzzle - user) / 400));
  return Math.round(Math.max(400, Math.min(2500, user + k * (score - expected))));
}

/** Escolhe até `n` puzzles dos temas, perto do rating do jogador, evitando os já resolvidos. */
export function selectPuzzles(all: Puzzle[], themes: string[], rating: number, solved: Set<string>, n = 10, rng = Math.random): Puzzle[] {
  const pool = all.filter((p) => !solved.has(p.id) && (themes.length === 0 || p.themes.some((t) => themes.includes(t))));
  for (const width of [150, 300, 600, 2000]) {
    const near = pool.filter((p) => Math.abs(p.rating - rating) <= width);
    if (near.length >= n || width === 2000) {
      const copy = [...near];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy.slice(0, n).sort((a, b) => a.rating - b.rating);
    }
  }
  return [];
}
