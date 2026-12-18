import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { BASIC_LESSONS, chapters } from './lessons';
import { accepted, enemySquares, lessonChess, minMoves, tryMove } from './play';

describe('lições do básico', () => {
  it('ids únicos e capítulos em sequência', () => {
    expect(new Set(BASIC_LESSONS.map((l) => l.id)).size).toBe(BASIC_LESSONS.length);
    expect(chapters().map((c) => c.chapter)).toEqual(['As peças', 'Capturas', 'Regras especiais', 'Xeque-mate', 'Como começar', 'Táticas básicas']);
  });

  for (const l of BASIC_LESSONS)
    it(`${l.title}: todas as tarefas têm solução`, () => {
      for (const [i, s] of l.steps.entries()) {
        const where = `${l.id} passo ${i + 1}`;
        expect(() => lessonChess(s.fen), where).not.toThrow();
        if (s.kind === 'estrelas') {
          for (const t of s.stars) expect(lessonChess(s.fen).get(t as never), where).toBeFalsy();
          expect(minMoves(s.fen, s.stars), where).not.toBeNull();
        }
        if (s.kind === 'capturar') {
          expect(enemySquares(s.fen).length, where).toBeGreaterThan(0);
          expect(minMoves(s.fen, enemySquares(s.fen)), where).not.toBeNull();
        }
        if (s.kind === 'lance') {
          // Tarefas de um lance usam posições de verdade, com os dois reis
          const real = new Chess(s.fen);
          const good = real.moves({ verbose: true }).filter((m) => {
            const r = tryMove(s.fen, m.from, m.to)!;
            return accepted(s.accept, r.move, r.chess);
          });
          expect(good.length, where).toBeGreaterThan(0);
          if (Array.isArray(s.accept)) expect(good.length, where).toBe(s.accept.length);
          // Nenhum lance aceito pode ser um erro grave explicado em `wrong`
          for (const u of Object.keys(s.wrong ?? {})) {
            expect(real.moves({ verbose: true }).some((m) => m.from + m.to === u), `${where} ${u}`).toBe(true);
            expect(good.some((m) => m.from + m.to === u), where).toBe(false);
          }
        }
      }
    });

  it('casos conhecidos', () => {
    expect(minMoves('8/8/8/8/8/8/8/R7 w - - 0 1', ['a5', 'f5'])).toBe(2);
    expect(minMoves('8/8/8/8/8/8/8/1N6 w - - 0 1', ['c3', 'd5', 'f6'])).toBe(3);
    // Afogar não é mate
    const r = tryMove('7k/8/6K1/8/8/8/8/5Q2 w - - 0 1', 'f1', 'f7')!;
    expect(r.chess.isStalemate()).toBe(true);
    expect(accepted('mate', r.move, r.chess)).toBe(false);
  });
});

describe('progresso no backup', async () => {
  const { mergePrefs, parseBackup } = await import('../lib/backup');
  it('junta as lições concluídas dos dois lados e ignora lixo', () => {
    expect(mergePrefs({ basics: { torre: { done: true } } }, { basics: { bispo: { done: true }, torre: { done: false } } }).basics).toEqual({
      torre: { done: true },
      bispo: { done: true },
    });
    const file = JSON.stringify({ app: 'tutor-de-xadrez', format: 1, games: [], exercises: [], prefs: { basics: { rei: { done: true }, x: 3 } } });
    expect(parseBackup(file).prefs.basics).toEqual({ rei: { done: true } });
  });
});
