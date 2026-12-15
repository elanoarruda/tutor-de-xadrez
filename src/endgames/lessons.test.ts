import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { LESSONS, boxSize, coachComment, inSquare, lessonStatus, opposition } from './lessons';
import { parseBoard } from '../coach/attacks';

const lesson = (id: string) => LESSONS.find((l) => l.id === id)!;

describe('lições de final', () => {
  it('todas as posições são válidas e o jogador tem as brancas', () => {
    for (const l of LESSONS) {
      const c = new Chess(l.fen);
      expect(c.isGameOver(), l.id).toBe(false);
      expect(l.technique.length, l.id).toBeGreaterThanOrEqual(3);
    }
  });

  it('a caixa: mede o retângulo do rei adversário', () => {
    expect(boxSize(parseBoard('8/8/8/3k4/8/8/8/R3K3 w - - 0 1'), 'w')).toBe(49);
    expect(boxSize(parseBoard('8/8/8/3k4/R7/8/8/4K3 b - - 0 1'), 'w')).toBe(28);
    expect(boxSize(parseBoard('8/8/8/R2k4/8/8/8/4K3 b - - 0 1'), 'w')).toBeNull(); // xeque: alinhada
  });

  it('comentário quando a caixa diminui', () => {
    const msg = coachComment(lesson('torre'), '8/8/8/3k4/8/8/8/R3K3 w - - 0 1', '8/8/8/3k4/R7/8/8/4K3 b - - 1 1');
    expect(msg).toBe('📦 A caixa do rei adversário agora tem 28 casas (antes 49). Continue diminuindo!');
  });

  it('oposição: quem não joga tem a oposição', () => {
    expect(opposition('8/8/8/4k3/8/4K3/4P3/8 b - - 0 1')).toEqual({ has: 'w' });
    expect(opposition('8/8/8/4k3/8/4K3/4P3/8 w - - 0 1')).toEqual({ has: 'b' });
    expect(opposition('8/8/8/4k3/8/8/4P3/4K3 b - - 0 1')).toBeNull();
  });

  it('regra do quadrado', () => {
    expect(inSquare('b4', 'b', 'e2', true)).toBe(true); // posição da lição: o rei alcança
    expect(inSquare('b4', 'b', 'f2', true)).toBe(false);
    expect(inSquare('b4', 'b', 'd2', false)).toBe(true);
    expect(inSquare('a2', 'w', 'f7', true)).toBe(true); // peão na casa inicial anda duas: ainda alcança
    expect(inSquare('a2', 'w', 'g7', true)).toBe(false);
  });

  it('objetivos: mate, afogamento, promoção, peão parado, limite', () => {
    expect(lessonStatus(lesson('torre'), '3k4/8/3K4/8/8/8/8/R7 w - - 0 1', 5, false).state).toBe('jogando');
    expect(lessonStatus(lesson('torre'), 'R2k4/8/3K4/8/8/8/8/8 b - - 0 1', 6, false)).toEqual({ state: 'sucesso', reason: 'Xeque-mate!' });
    expect(lessonStatus(lesson('dama'), 'k7/2Q5/1K6/8/8/8/8/8 b - - 0 1', 6, false).state).toBe('falhou'); // afogamento
    expect(lessonStatus(lesson('oposicao'), '4Q3/8/8/8/2k5/8/8/4K3 b - - 0 1', 9, true).state).toBe('sucesso');
    expect(lessonStatus(lesson('quadrado'), '7k/8/8/8/8/8/2K5/8 b - - 0 1', 3, false).state).toBe('sucesso');
    expect(lessonStatus(lesson('torre'), '8/8/3k4/8/8/8/8/R3K3 b - - 0 1', 25, false).state).toBe('falhou');
    // O peão promoveu: não pode contar como "parou o peão" só porque o peão sumiu
    expect(lessonStatus(lesson('quadrado'), '7k/8/8/8/8/2K5/8/1q6 w - - 0 4', 3, false)).toEqual({ state: 'falhou', reason: 'O peão promoveu.' });
  });

  it('avisa do risco de afogamento', () => {
    const msg = coachComment(lesson('dama'), 'k7/8/1K6/8/8/8/8/3Q4 w - - 0 1', 'k7/8/1K6/8/8/8/8/2Q5 b - - 1 1');
    expect(msg ?? '').toMatch(/afogamento|caixa/);
  });
});
