import { describe, expect, it } from 'vitest';
import { isPuzzleMoveCorrect, puzzleStart, selectPuzzles, updateRating, THEME_TO_PUZZLES, PUZZLE_THEMES_PT, type Puzzle } from './puzzle';
import { THEME_LESSONS } from '../coach/themes';

// Puzzle no formato do Lichess: o adversário joga o primeiro lance (2...Nc6?? não; aqui 3...Nf6), o jogador dá o mate
const scholar: Puzzle = {
  id: 'teste1',
  fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
  moves: ['g8f6', 'h5f7'],
  rating: 600,
  themes: ['mateIn1'],
};

describe('puzzles', () => {
  it('começa depois do lance do adversário', () => {
    const s = puzzleStart(scholar);
    expect(s.color).toBe('w');
    expect(s.solution).toEqual(['h5f7']);
    expect(s.fen.split(' ')[1]).toBe('w');
  });

  it('confere o lance e aceita qualquer mate', () => {
    const s = puzzleStart(scholar);
    expect(isPuzzleMoveCorrect(s.fen, s.solution, 0, 'h5f7')).toBe(true);
    expect(isPuzzleMoveCorrect(s.fen, s.solution, 0, 'c4f7')).toBe(false);
  });

  it('rating sobe ao resolver e desce ao errar', () => {
    expect(updateRating(800, 800, 1)).toBe(816);
    expect(updateRating(800, 800, 0)).toBe(784);
    expect(updateRating(800, 1200, 1)).toBeGreaterThan(820); // difícil vale mais
  });

  it('seleciona perto do rating, do tema certo, sem repetir', () => {
    const mk = (id: string, rating: number, themes: string[]): Puzzle => ({ ...scholar, id, rating, themes });
    const all = [mk('a', 700, ['fork']), mk('b', 820, ['fork']), mk('c', 900, ['pin']), mk('d', 1300, ['fork']), mk('e', 810, ['fork'])];
    const sel = selectPuzzles(all, ['fork'], 800, new Set(['e']), 2, () => 0.5);
    expect(sel.every((p) => p.themes.includes('fork') && p.id !== 'e')).toBe(true);
    expect(sel.map((p) => p.id).sort()).toEqual(['a', 'b']);
  });

  it('todo tipo de erro aponta para temas de puzzle com nome em português', () => {
    for (const theme of Object.keys(THEME_LESSONS)) {
      const ps = THEME_TO_PUZZLES[theme as keyof typeof THEME_TO_PUZZLES];
      expect(ps.length, theme).toBeGreaterThan(0);
      for (const p of ps) expect(PUZZLE_THEMES_PT[p], p).toBeDefined();
    }
  });
});
