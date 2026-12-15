import { describe, expect, it } from 'vitest';
import { quietMoveReason } from './quietMove';
import { buildHint } from './hints';
import { START_FEN } from '../lib/game';

describe('motivos de lances tranquilos', () => {
  it('prepara um garfo de cavalo', () => {
    const r = quietMoveReason('r3k3/7p/8/8/8/2N5/8/4K3 w - - 0 1', ['c3b5', 'h7h6', 'b5c7'])!;
    expect(r.why).toContain('Prepara um garfo de cavalo');
    expect(r.why).toContain('vem Cc7+ (cavalo para c7, com xeque)');
    expect(r.principle).toMatch(/dois lances à frente/);
  });

  it('cria uma ameaça', () => {
    const r = quietMoveReason('4k3/8/8/3n4/8/8/8/R3K3 w - - 0 1', ['a1a5'])!;
    expect(r.why).toBe('Cria uma ameaça: a torre passa a atacar o cavalo de d5. O adversário precisa gastar um lance para se defender.');
  });

  it('troca de peças', () => {
    const r = quietMoveReason('4k3/8/4p3/3q4/8/8/3Q4/4K3 w - - 0 1', ['d2d5', 'e6d5'])!;
    expect(r.why).toContain('Troca a dama de d5 pela dama');
  });

  it('torre na coluna aberta', () => {
    const r = quietMoveReason('4k3/pp4pp/8/8/8/8/PP4PP/R3K3 w - - 0 1', ['a1d1'])!;
    expect(r.why).toContain('coluna d, aberta');
    expect(r.principle).toBe('Torres pertencem às colunas abertas.');
  });

  it('ativa uma peça presa', () => {
    const r = quietMoveReason('4k3/8/8/8/8/8/4P3/4KB2 w - - 0 1', ['f1d3'])!;
    expect(r.why).toMatch(/^Ativa o bispo: ele passa de \d+ para \d+ casas disponíveis\.$/);
  });

  it('ganha espaço no centro com peão', () => {
    expect(quietMoveReason('4k3/8/8/8/8/8/3P4/4K3 w - - 0 1', ['d2d4'])?.why).toContain('Ganha espaço no centro');
  });

  it('a solução da dica usa o motivo (sem frase genérica)', () => {
    const h = buildHint('4k3/pp4pp/8/8/8/8/PP4PP/R3K3 w - - 0 30', {
      multipv: 1,
      depth: 18,
      score: { type: 'cp', value: 50 },
      pv: ['a1d1'],
    });
    expect(h.solution.why).toContain('coluna d');
    expect(h.solution.why).not.toContain('mantém a melhor posição');
  });

  it('abertura continua com princípio de desenvolvimento', () => {
    const h = buildHint(START_FEN, { multipv: 1, depth: 18, score: { type: 'cp', value: 20 }, pv: ['g1f3'] });
    expect(h.solution.why).toContain('desenvolve o cavalo');
  });
});

describe('prioridade dos motivos', () => {
  it('na abertura, a troca explica melhor que "ocupa o centro" (4.Cxd4)', () => {
    // 1.e4 e5 2.Nf3 Nc6 3.Bc4 Nd4 — 4.Nxd4 exd4
    const fen = 'r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    const h = buildHint(fen, { multipv: 1, depth: 18, score: { type: 'cp', value: 60 }, pv: ['f3d4', 'e5d4'] });
    expect(h.solution.why).toContain('Troca o cavalo de d4 pelo cavalo');
  });
});
