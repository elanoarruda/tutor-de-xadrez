import { describe, expect, it } from 'vitest';
import { parsePgn } from '../lib/game';
import { gamePhase, passedPawns, positionalFindings } from './positional';
import { parseBoard } from './attacks';

const ids = (pgn: string, i = -1) => {
  const g = parsePgn(pgn);
  const idx = i < 0 ? g.moves.length + i : i;
  return positionalFindings(g.moves, idx).map((f) => f.id);
};

describe('princípios de abertura', () => {
  it('desenvolvimento e centro', () => {
    expect(ids('1. e4 e5 2. Nf3')).toContain('desenvolve');
    expect(ids('1. e4')).toContain('centro');
  });
  it('dama cedo', () => expect(ids('1. e4 e5 2. Qh5')).toContain('dama-cedo'));
  it('mesma peça duas vezes', () => expect(ids('1. e4 e5 2. Nf3 Nc6 3. Ng5')).toContain('mesma-peca'));
  it('mover peça atacada de novo não é erro de princípio', () => {
    expect(ids('1. e4 e5 2. Nf3 Nf6 3. Nc3 Nc6 4. d4 d6 5. d5 Nb8')).not.toContain('mesma-peca');
  });
  it('roque', () => expect(ids('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O')).toContain('roque'));
  it('peão da borda', () => expect(ids('1. h4')).toContain('peao-borda'));
});

describe('segurança do rei', () => {
  it('rei no centro depois do lance 10', () => {
    const pgn = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. d3 d6 5. Nc3 Nf6 6. Be3 Be6 7. Qd2 Qd7 8. a3 a6 9. h3 h6 10. b4';
    expect(ids(pgn)).toContain('rei-centro');
  });
  it('escudo de peões quebrado depois do roque', () => {
    const pgn = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O Nf6 5. g4 d6 6. h4';
    expect(ids(pgn)).toContain('escudo-quebrado');
  });
});

describe('final', () => {
  it('fase de final', () => expect(gamePhase('8/5k2/8/3P4/8/8/5K2/8 w - - 0 40')).toBe('final'));
  it('peão passado', () => expect(passedPawns(parseBoard('8/5k2/8/3P4/8/8/1p3K2/8 w - - 0 40'), 'w')).toEqual(['d5']));
  it('ativar o rei no final', () => {
    const g = parsePgn('[SetUp "1"]\n[FEN "8/5k2/8/3P4/8/8/8/6K1 w - - 0 40"]\n\n40. Kf2');
    expect(positionalFindings(g.moves, 0).map((f) => f.id)).toContain('rei-ativo');
  });
  it('torre atrás do peão passado', () => {
    const g = parsePgn('[SetUp "1"]\n[FEN "6k1/8/8/3P4/8/8/8/R5K1 w - - 0 40"]\n\n40. Rd1');
    expect(positionalFindings(g.moves, 0).map((f) => f.id)).toContain('torre-atras-passado');
  });
});

describe('texto do controle do centro', () => {
  it('diferencia ocupar e controlar', () => {
    const g = parsePgn('1. e4');
    expect(positionalFindings(g.moves, 0).find((f) => f.id === 'centro')!.what).toBe('O lance ocupa e4 e controla d5 — casas centrais.');
  });
});
