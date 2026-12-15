import { describe, expect, it } from 'vitest';
import { introScript, keyMoments, moveScript, sanToSpeech, speechify } from './spokenText';
import { parsePgn } from '../lib/game';
import { ACCEPTANCE_PGN } from '../test/fixtures';
import { reviewMoves } from '../coach/review';
import { positionKey } from '../engine/pv';
import type { PositionAnalysis } from '../engine/types';

describe('notação falada', () => {
  it.each([
    ['Tc6+', 'torre c6, xeque'],
    ['Rf6', 'rei f6'],
    ['Bxa1', 'bispo captura em a1'],
    ['exd5', 'peão de e captura em d5'],
    ['e4', 'peão e4'],
    ['Dxf7#', 'dama captura em f7, xeque-mate'],
    ['e8=D+', 'peão e8, promove a dama, xeque'],
    ['O-O', 'roque pequeno'],
    ['O-O-O+', 'roque grande, xeque'],
    ['Cbd7', 'cavalo d7'],
  ])('%s → %s', (san, spoken) => expect(sanToSpeech(san)).toBe(spoken));
});

describe('texto para fala', () => {
  it('troca a notação pela descrição por extenso e tira números de lance', () => {
    expect(speechify('Melhor lance: Tc6+ (torre para c6, com xeque).')).toBe('Melhor lance: torre para c6, com xeque.');
    expect(speechify('Depois do xeque 39. Tc6+, o rei sai.')).toBe('Depois do xeque torre c6, xeque, o rei sai.');
  });
  it('não lê casas citadas como lances', () => {
    expect(speechify('a torre de g5 fica sem defesa')).toBe('a torre de g5 fica sem defesa');
  });
  it('mantém números que não são lances', () => {
    expect(speechify('Seu rei continua no centro no lance 14. Com o centro aberto, cuidado.')).toBe(
      'Seu rei continua no centro no lance 14. Com o centro aberto, cuidado.',
    );
  });
  it('lance de peão com descrição por extenso', () => {
    expect(speechify('Melhor era a6 (peão para a6).')).toBe('Melhor era peão para a6.');
  });

  it('limpa emojis e símbolos', () => {
    expect(speechify('🎉 Certo! −3% ?? — ok')).toBe('Certo! menos 3 por cento, ok');
  });
});

describe('roteiro da revisão falada', () => {
  const game = parsePgn(ACCEPTANCE_PGN);
  const kf6 = game.moves[75];
  const an = (fen: string, value: number, pv: string[]): PositionAnalysis => ({
    fen,
    depth: 18,
    done: true,
    lines: [{ multipv: 1, depth: 18, score: { type: 'cp', value }, pv }],
  });
  const store: Record<string, PositionAnalysis> = {
    [positionKey(kf6.fenBefore)]: an(kf6.fenBefore, -431, ['g5b5', 'f4f3']),
    [positionKey(kf6.fenAfter)]: an(kf6.fenAfter, 540, ['c4c6', 'f6e7', 'f4g5']),
  };
  const reviews = reviewMoves(game.startFen, game.moves, (f) => store[positionKey(f)] ?? an(f, 0, ['a1a1']));

  it('38...Rf6 falado como na revisão do tutor', () => {
    const s = moveScript(reviews[75]!, game.moves);
    expect(s).toBe(
      'Lance 38 das pretas: rei f6. Capivarada! O adversário responde com torre c6, xeque. Desvio: o lance obriga o rei de f6 a sair, e a torre de g5 fica sem defesa. Melhor era torre para b5. Cuidado com peças que dependem de um único defensor: um xeque ou ataque pode desviá-lo.',
    );
    expect(s).not.toMatch(/Sequência|\s\d+\.{1,3}\s/);
  });

  it('versão curta: uma frase só e sem o princípio', () => {
    const s = moveScript(reviews[75]!, game.moves, { detail: 'curto' });
    expect(s).not.toContain('Cuidado com peças');
  });

  it('momentos principais: erros, capivaradas e saída da teoria', () => {
    const k = keyMoments(reviews, 5);
    expect(k).toContain(75);
    expect(k).toContain(5);
    expect([...k].sort((a, b) => a - b)).toEqual(k);
  });

  it('introdução', () => {
    expect(introScript({ opening: 'Defesa Philidor', accuracy: { w: 78.2, b: 67 }, moments: 3, mode: 'principais' })).toBe(
      'Revisão da partida. Abertura: Defesa Philidor. Precisão: brancas 78 por cento, pretas 67 por cento. Vamos ver os 3 momentos principais.',
    );
  });
});

describe('sequência removida sem sobras', () => {
  it('"Sequência: 15... Bxg5 — você perde" vira frase limpa', () => {
    const game = parsePgn('1. e4 d5 2. exd5 e5 3. Nc3 Bd6 4. Nf3 Nf6 5. Bc4 Nbd7 6. d4 O-O 7. O-O a6 8. Bb5');
    const bb5 = game.moves[14];
    const an = (fen: string, value: number, pv: string[]): PositionAnalysis => ({ fen, depth: 18, done: true, lines: [{ multipv: 1, depth: 18, score: { type: 'cp', value }, pv }] });
    const store: Record<string, PositionAnalysis> = {
      [positionKey(bb5.fenBefore)]: an(bb5.fenBefore, 40, ['f1e1']),
      [positionKey(bb5.fenAfter)]: an(bb5.fenAfter, -300, ['a6b5', 'c3b5', 'e5d4']),
    };
    const r = reviewMoves(game.startFen, game.moves, (f) => store[positionKey(f)] ?? an(f, 0, ['a1a1']))[14]!;
    const s = moveScript(r, game.moves);
    expect(s).not.toMatch(/\.\.|Sequência|captura em b5,/);
    expect(s).toContain('O bispo de b5 pode ser capturado pelo peão de a6, que vale menos.');
  });
});
