import { describe, expect, it } from 'vitest';
import { suggestionsAllowed } from './suggestions';

describe('sugestões de lance só quando pedidas', () => {
  it('tabuleiro livre e contra o computador: só com "Ver melhor lance"', () => {
    expect(suggestionsAllowed('livre', false)).toBe(false);
    expect(suggestionsAllowed('computador', false)).toBe(false);
    expect(suggestionsAllowed('livre', true)).toBe(true);
  });
  it('revisão de partida importada: sempre', () => {
    expect(suggestionsAllowed('pgn', false)).toBe(true);
  });
});

import { hideReplyFor } from './suggestions';
import { explainMistake } from '../coach/explainMistake';
import { reviewMoves } from '../coach/review';
import { moveScript } from '../speech/spokenText';
import { parsePgn } from '../lib/game';
import { ACCEPTANCE_PGN } from '../test/fixtures';
import { positionKey } from '../engine/pv';
import type { PositionAnalysis } from '../engine/types';

describe('esconder a resposta do adversário no tabuleiro livre', () => {
  it('só no tabuleiro livre, só no último lance e só com a seta desligada', () => {
    expect(hideReplyFor('livre', false, 6, 6)).toBe(true);
    expect(hideReplyFor('livre', false, 5, 6)).toBe(false); // o adversário já respondeu
    expect(hideReplyFor('livre', true, 6, 6)).toBe(false); // pediu o melhor lance
    expect(hideReplyFor('computador', false, 6, 6)).toBe(false);
    expect(hideReplyFor('pgn', false, 6, 6)).toBe(false);
  });

  const game = parsePgn(ACCEPTANCE_PGN);
  const kf6 = game.moves[75];
  const an = (fen: string, value: number, pv: string[]): PositionAnalysis => ({ fen, depth: 18, done: true, lines: [{ multipv: 1, depth: 18, score: { type: 'cp', value }, pv }] });
  const store: Record<string, PositionAnalysis> = {
    [positionKey(kf6.fenBefore)]: an(kf6.fenBefore, -431, ['g5b5', 'f4f3']),
    [positionKey(kf6.fenAfter)]: an(kf6.fenAfter, 540, ['c4c6', 'f6e7', 'f4g5']),
  };
  const r = reviewMoves(game.startFen, game.moves, (f) => store[positionKey(f)] ?? an(f, 0, ['a1a1']))[75]!;

  it('a explicação escondida não cita o lance do adversário, mas mantém "Melhor era"', () => {
    const e = explainMistake(r, game.moves, { hideReply: true });
    expect(e.why).not.toMatch(/Tc6|desvio|g5/i);
    expect(e.why).toMatch(/resposta forte/);
    expect(e.threat).toBeUndefined();
    expect(e.better?.text).toBe('Tb5 (torre para b5)');
    expect(e.principle).not.toMatch(/desvi/i);
  });

  it('a fala também esconde', () => {
    const s = moveScript(r, game.moves, { hideReply: true });
    expect(s).not.toMatch(/torre c6|desvio/i);
    expect(s).toContain('Melhor era torre para b5');
  });
});
