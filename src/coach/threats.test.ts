import { describe, expect, it } from 'vitest';
import { nullMoveFen, threatFrom } from './threats';
import type { EngineLine, PositionAnalysis } from '../engine/types';
import { START_FEN } from '../lib/game';

const an = (fen: string, score: EngineLine['score'], pv: string[]): PositionAnalysis => ({
  fen,
  depth: 12,
  done: true,
  lines: [{ multipv: 1, depth: 12, score, pv }],
});

describe('lance nulo', () => {
  it('troca a vez e limpa o en passant', () => {
    expect(nullMoveFen('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2')).toBe(
      'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2',
    );
  });
  it('em xeque não existe lance nulo', () => {
    expect(nullMoveFen('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')).toBeNull();
  });
});

describe('ameaça do adversário (motor)', () => {
  it('Mate do Pastor: depois de 3.Bc4, as brancas ameaçam Dxf7#', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3';
    const t = threatFrom(fen, an(fen, { type: 'cp', value: -30 }, ['g7g6']), an(nullMoveFen(fen)!, { type: 'mate', value: 1 }, ['h5f7']))!;
    expect(t.mateIn).toBe(1);
    expect(t.move).toBe('Dxf7# (dama captura o peão em f7, xeque-mate)');
    expect(t.text).toBe('O adversário ameaça Dxf7# (dama captura o peão em f7, xeque-mate). Isso seria xeque-mate!');
  });

  it('garfo de cavalo ameaçado', () => {
    const fen = 'r3k3/8/8/1N6/8/8/8/4K3 b - - 0 1';
    const t = threatFrom(fen, an(fen, { type: 'cp', value: 0 }, ['a8a5']), an(nullMoveFen(fen)!, { type: 'cp', value: 500 }, ['b5c7', 'e8d7', 'c7a8']))!;
    expect(t.text).toContain('O adversário ameaça Cc7+ (cavalo para c7, com xeque).');
    expect(t.text).toContain('Garfo de cavalo: ataca o rei e a torre de a8 ao mesmo tempo.');
    expect(t.gain).toBe(5);
  });

  it('peça pendurada: ameaça capturar', () => {
    const fen = '4k3/8/8/3n4/8/8/8/3QK3 b - - 0 1';
    const t = threatFrom(fen, an(fen, { type: 'cp', value: -900 }, ['d5f6']), an(nullMoveFen(fen)!, { type: 'cp', value: 1200 }, ['d1d5']))!;
    expect(t.text).toBe('O adversário ameaça Dxd5 (dama captura o cavalo em d5). Assim ganha o cavalo de d5 (3 pontos de material).');
  });

  it('sem ameaça séria: só o valor de um tempo', () => {
    const nf = nullMoveFen(START_FEN)!;
    expect(threatFrom(START_FEN, an(START_FEN, { type: 'cp', value: 20 }, ['e2e4']), an(nf, { type: 'cp', value: -60 }, ['e7e5']))).toBeNull();
  });

  it('sem análise não inventa ameaça', () => {
    expect(threatFrom(START_FEN, null, null)).toBeNull();
  });
});

import { parsePgn } from '../lib/game';
import { reviewMoves } from './review';
import { explainMistake } from './explainMistake';
import { buildHint } from './hints';
import { buildChecklist } from './checklist';
import { positionKey } from '../engine/pv';

describe('ameaças nas explicações, dicas e checklist', () => {
  // Pretas para jogar; o cavalo de d5 está atacado pela dama e sem defesa.
  const FEN = 'r3k3/8/8/3n4/8/8/8/3QK3 b - - 0 30';
  const NULL = nullMoveFen(FEN)!;
  const before = an(FEN, { type: 'cp', value: 0 }, ['d5f6', 'd1e2']);
  const nul = an(NULL, { type: 'cp', value: 350 }, ['d1d5']);

  it('erro que ignora uma ameaça que já existia vira "ameaça ignorada"', () => {
    const g = parsePgn(`[SetUp "1"]\n[FEN "${FEN}"]\n\n30... Ke7`);
    const m = g.moves[0];
    const store: Record<string, PositionAnalysis> = {
      [positionKey(FEN)]: before,
      [positionKey(NULL)]: nul,
      [positionKey(m.fenAfter)]: an(m.fenAfter, { type: 'cp', value: 350 }, ['d1d5', 'a8d8']),
    };
    const r = reviewMoves(g.startFen, g.moves, (f) => store[positionKey(f)] ?? null)[0]!;
    expect(r.threat?.uci).toBe('d1d5');
    const e = explainMistake(r, g.moves);
    expect(e.theme).toBe('ameaca-ignorada');
    expect(e.why).toContain('O adversário já ameaçava Dxd5 (dama captura o cavalo em d5) antes do seu lance, e 30... Re7 não resolveu isso.');
    expect(e.principle).toMatch(/o que ele ameaça agora/);
  });

  it('dica aponta a ameaça quando o melhor lance é uma defesa', () => {
    const t = threatFrom(FEN, before, nul)!;
    const h = buildHint(FEN, before.lines[0], [], t);
    expect(h.question).toMatch(/ameaça algo/);
    expect(h.clue).toContain('O adversário ameaça Dxd5');
    expect(h.solution.why).toMatch(/^Defende a ameaça do adversário \(Dxd5\)\./);
  });

  it('dica não fala da ameaça quando temos uma tática melhor', () => {
    // Brancas: Cc7+ é garfo; mesmo que as pretas ameacem algo, a dica fala do garfo
    const fen = 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1';
    const fake = { uci: 'a8a1', move: 'Ta1+', text: 'O adversário ameaça Ta1+.', loss: 30, gain: 0, squares: ['a8', 'a1'] };
    const h = buildHint(fen, { multipv: 1, depth: 18, score: { type: 'cp', value: 500 }, pv: ['b5c7', 'e8d7', 'c7a8'] }, [], fake);
    expect(h.clue).toContain('garfo de cavalo');
  });

  it('checklist mostra a ameaça encontrada pelo motor', () => {
    const t = threatFrom(FEN, before, nul)!;
    expect(buildChecklist(FEN, null, t, true)[0].answer[0]).toBe(`🔎 ${t.text}`);
    expect(buildChecklist('4k3/8/8/8/8/8/8/4K3 w - - 0 1', null, null, true)[0].answer[0]).toMatch(/motor não encontrou nenhuma ameaça/);
  });
});

describe('prioridade do mate', () => {
  it('quem tem mate forçado não recebe aviso de ameaça', () => {
    // Depois de 3...Nf6?? as brancas têm Dxf7#; a "ameaça" Cxh5 das pretas não deve aparecer
    const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
    expect(threatFrom(fen, an(fen, { type: 'mate', value: 1 }, ['h5f7']), an(nullMoveFen(fen)!, { type: 'cp', value: -900 }, ['f6h5']))).toBeNull();
  });
});
