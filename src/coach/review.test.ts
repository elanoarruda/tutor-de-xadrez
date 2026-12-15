import { describe, expect, it } from 'vitest';
import { parsePgn } from '../lib/game';
import { ACCEPTANCE_PGN } from '../test/fixtures';
import { reviewMoves, type AnalysisLookup } from './review';
import { explainMistake } from './explainMistake';
import type { EngineLine, PositionAnalysis } from '../engine/types';
import { positionKey } from '../engine/pv';

const game = parsePgn(ACCEPTANCE_PGN);
const KF6 = 75; // índice de 38...Kf6

function analysis(fen: string, lines: Omit<EngineLine, 'depth' | 'multipv'>[]): PositionAnalysis {
  return { fen, depth: 14, done: true, lines: lines.map((l, i) => ({ ...l, depth: 14, multipv: i + 1 })) };
}

/** Linhas do motor fixas (as que o Stockfish encontra nessas posições). */
function lookupFor(extra: Record<string, PositionAnalysis>): AnalysisLookup {
  return (fen) => extra[positionKey(fen)] ?? analysis(fen, [{ score: { type: 'cp', value: 0 }, pv: ['a1a1'] }]);
}

describe('38...Kf6 do critério de aceite', () => {
  const kf6 = game.moves[KF6];
  // Avaliações reais do Stockfish 17.1 (profundidade 18) nesta posição
  const before = analysis(kf6.fenBefore, [
    { score: { type: 'cp', value: -431 }, pv: ['g5b5', 'f4f3'] },
    { score: { type: 'cp', value: -430 }, pv: ['g5d5', 'f4e4'] },
    { score: { type: 'cp', value: -420 }, pv: ['g5e5', 'c4c1'] },
    { score: { type: 'cp', value: -369 }, pv: ['g5g6', 'c4c5'] },
    { score: { type: 'cp', value: 493 }, pv: ['g7f6', 'c4c6', 'f6g7', 'f4g5'] },
    { score: { type: 'cp', value: 528 }, pv: ['g5c5', 'c4c5'] },
  ]);
  const after = analysis(kf6.fenAfter, [{ score: { type: 'cp', value: 540 }, pv: ['c4c6', 'f6e7', 'f4g5', 'f7f6'] }]);
  const lookup = lookupFor({ [positionKey(kf6.fenBefore)]: before, [positionKey(kf6.fenAfter)]: after });

  it('é classificado como capivarada das pretas', () => {
    expect(kf6.san).toBe('Kf6');
    const r = reviewMoves(game.startFen, game.moves, lookup)[KF6]!;
    expect(r.cls).toBe('capivarada');
    expect(r.move.color).toBe('b');
  });

  it('explica a torre de g5 sem defesa após 39.Tc6+ e aponta Tg6/Tc5', () => {
    const r = reviewMoves(game.startFen, game.moves, lookup)[KF6]!;
    const e = explainMistake(r);
    expect(e.what).toBe('38... Rf6 foi uma capivarada.');
    expect(e.threat?.san).toBe('Tc6+');
    expect(e.why).toContain('39. Tc6+');
    expect(e.why).toContain('a torre de g5 fica sem defesa');
    expect(e.why).toContain('você perde sua torre');
    expect(e.better?.san).toBe('Tb5');
    expect(e.alternatives).toContain('Tg6');
    // 38...Tc5 perde a torre para 39.Txc5 — não pode ser sugerido
    expect(e.alternatives).not.toContain('Tc5');
  });
});

describe('reviewMoves', () => {
  it('retorna null onde falta análise', () => {
    const r = reviewMoves(game.startFen, game.moves.slice(0, 4), () => null);
    expect(r).toEqual([null, null, null, null]);
  });

  it('marca lances de livro só enquanto a partida está na teoria', () => {
    const book = new Set(game.moves.slice(0, 3).map((m) => m.fenAfter));
    const r = reviewMoves(game.startFen, game.moves.slice(0, 6), lookupFor({}), (f) => book.has(f));
    expect(r.map((x) => x?.cls)).toEqual(['livro', 'livro', 'livro', 'excelente', 'excelente', 'excelente']);
  });

  it('mate no tabuleiro conta como vitória sem precisar do motor', () => {
    const g = parsePgn('1. f3 e5 2. g4 Qh4#');
    const afterG4 = g.moves[2].fenAfter;
    const mateIn1 = analysis(afterG4, [{ score: { type: 'mate', value: -1 }, pv: ['d8h4'] }]);
    const r = reviewMoves(g.startFen, g.moves, lookupFor({ [positionKey(afterG4)]: mateIn1 }));
    expect(r[3]?.winAfter).toBe(0);
    expect(r[3]?.cls).toBe('melhor');
    expect(r[2]?.cls).toBe('capivarada'); // 2.g4?? permite o mate
  });
});

import { annotatedPgn } from './annotatePgn';

describe('annotatedPgn', () => {
  it('gera PGN com NAG e comentário que pode ser reimportado', () => {
    const kf6 = game.moves[KF6];
    const lookup = lookupFor({
      [positionKey(kf6.fenBefore)]: analysis(kf6.fenBefore, [
        { score: { type: 'cp', value: -431 }, pv: ['g5b5', 'f4f3'] },
        { score: { type: 'cp', value: -369 }, pv: ['g5g6', 'c4c5'] },
      ]),
      [positionKey(kf6.fenAfter)]: analysis(kf6.fenAfter, [
        { score: { type: 'cp', value: 540 }, pv: ['c4c6', 'f6e7', 'f4g5'] },
      ]),
    });
    const pgn = annotatedPgn(game, reviewMoves(game.startFen, game.moves, lookup), '1-0');
    expect(pgn).toContain('38... Kf6??');
    expect(pgn).toContain('Melhor era Tb5');
    expect(pgn).toContain('[%eval 5.40]');
    expect(parsePgn(pgn).moves).toHaveLength(98);
  });
});

describe('explicação com detectores táticos', () => {
  it('14...Nd7 perde a torre de a8 para o garfo 16.Cc7+', () => {
    const nd7 = game.moves[27];
    expect(nd7.san).toBe('Nd7');
    const lookup = lookupFor({
      [positionKey(nd7.fenBefore)]: analysis(nd7.fenBefore, [{ score: { type: 'cp', value: 0 }, pv: ['a7a6'] }]),
      [positionKey(nd7.fenAfter)]: analysis(nd7.fenAfter, [
        { score: { type: 'cp', value: 450 }, pv: ['g5e7', 'd8e7', 'b5c7', 'e8d8', 'c7a8'] },
      ]),
    });
    const r = reviewMoves(game.startFen, game.moves, lookup)[27]!;
    const e = explainMistake(r, game.moves);
    expect(e.why).toContain('16. Cc7+ — Garfo de cavalo: ataca o rei e a torre de a8 ao mesmo tempo.');
    expect(e.principle).toMatch(/duas peças suas ao mesmo tempo/);
    expect(e.better?.text).toBe('a6 (peão para a6)');
  });

  it('erro sem tática na abertura usa o princípio (dama cedo)', () => {
    const g = parsePgn('1. e4 e5 2. Qh5 Nc6');
    const qh5 = g.moves[2];
    const lookup = lookupFor({
      [positionKey(qh5.fenBefore)]: analysis(qh5.fenBefore, [{ score: { type: 'cp', value: 40 }, pv: ['g1f3'] }]),
      [positionKey(qh5.fenAfter)]: analysis(qh5.fenAfter, [{ score: { type: 'cp', value: -150 }, pv: ['b8c6', 'f1c4'] }]),
    });
    const r = reviewMoves(g.startFen, g.moves, lookup)[2]!;
    // queda de ~17 pontos: "erro" pelos limiares do Chess.com (era "imprecisão" com os antigos 10/20/30)
    expect(r.cls).toBe('erro');
    const e = explainMistake(r, g.moves);
    expect(e.why).toContain('Você tirou a dama muito cedo.');
    expect(e.principle).toMatch(/Não tire a dama cedo/);
  });
});

describe('peça atacada por peça de menor valor', () => {
  it('8.Bb5?? axb5: o bispo é capturado pelo peão mesmo defendido', () => {
    const g = parsePgn('1. e4 d5 2. exd5 e5 3. Nc3 Bd6 4. Nf3 Nf6 5. Bc4 Nbd7 6. d4 O-O 7. O-O a6 8. Bb5');
    const bb5 = g.moves[14];
    const lookup = lookupFor({
      [positionKey(bb5.fenBefore)]: analysis(bb5.fenBefore, [{ score: { type: 'cp', value: 40 }, pv: ['f1e1'] }]),
      [positionKey(bb5.fenAfter)]: analysis(bb5.fenAfter, [{ score: { type: 'cp', value: -300 }, pv: ['a6b5', 'c3b5', 'e5d4'] }]),
    });
    const r = reviewMoves(g.startFen, g.moves, lookup)[14]!;
    const e = explainMistake(r, g.moves);
    expect(e.why).toContain('O bispo de b5 pode ser capturado pelo peão de a6, que vale menos. Mesmo defendido, a troca é ruim para você.');
    expect(e.principle).toMatch(/peças de menor valor/);
  });
});

describe('saldo de material', () => {
  it('quando recupera parte do material: "entrega e recebe menos em troca"', () => {
    const g = parsePgn('1. e4 d5 2. exd5 e5 3. Nc3 Bd6 4. Nf3 Nf6 5. Bc4 Nbd7 6. d4 O-O 7. O-O a6 8. Bb5');
    const bb5 = g.moves[14];
    const lookup = lookupFor({
      [positionKey(bb5.fenBefore)]: analysis(bb5.fenBefore, [{ score: { type: 'cp', value: 40 }, pv: ['f1e1'] }]),
      [positionKey(bb5.fenAfter)]: analysis(bb5.fenAfter, [{ score: { type: 'cp', value: -200 }, pv: ['a6b5', 'c3b5'] }]),
    });
    const e = explainMistake(reviewMoves(g.startFen, g.moves, lookup)[14]!, g.moves);
    expect(e.why).toContain('você entrega seu bispo e recebe menos em troca (saldo: −2 pontos de material)');
  });
});

describe('tema de cada erro (para padrões)', () => {
  it('38...Kf6 = defensor desviado; 14...Nd7 = garfo', () => {
    const kf6 = game.moves[KF6];
    const l1 = lookupFor({
      [positionKey(kf6.fenBefore)]: analysis(kf6.fenBefore, [{ score: { type: 'cp', value: -431 }, pv: ['g5b5', 'f4f3'] }]),
      [positionKey(kf6.fenAfter)]: analysis(kf6.fenAfter, [{ score: { type: 'cp', value: 540 }, pv: ['c4c6', 'f6e7', 'f4g5'] }]),
    });
    expect(explainMistake(reviewMoves(game.startFen, game.moves, l1)[KF6]!, game.moves).theme).toBe('desvio');

    const nd7 = game.moves[27];
    const l2 = lookupFor({
      [positionKey(nd7.fenBefore)]: analysis(nd7.fenBefore, [{ score: { type: 'cp', value: 0 }, pv: ['a7a6'] }]),
      [positionKey(nd7.fenAfter)]: analysis(nd7.fenAfter, [{ score: { type: 'cp', value: 450 }, pv: ['g5e7', 'd8e7', 'b5c7', 'e8d8', 'c7a8'] }]),
    });
    expect(explainMistake(reviewMoves(game.startFen, game.moves, l2)[27]!, game.moves).theme).toBe('garfo');
  });

  it('mate permitido', () => {
    const g = parsePgn('1. f3 e5 2. g4');
    const g4 = g.moves[2];
    const l = lookupFor({
      [positionKey(g4.fenBefore)]: analysis(g4.fenBefore, [{ score: { type: 'cp', value: -60 }, pv: ['b1c3'] }]),
      [positionKey(g4.fenAfter)]: analysis(g4.fenAfter, [{ score: { type: 'mate', value: -1 }, pv: ['d8h4'] }]),
    });
    expect(explainMistake(reviewMoves(g.startFen, g.moves, l)[2]!, g.moves).theme).toBe('mate-sofrido');
  });

  it('chance perdida: não capturou a peça de graça', () => {
    const g = parsePgn('[SetUp "1"]\n[FEN "4k3/8/8/3n4/8/8/8/3QK3 w - - 0 30"]\n\n30. Ke2');
    const m = g.moves[0];
    const l = lookupFor({
      [positionKey(m.fenBefore)]: analysis(m.fenBefore, [{ score: { type: 'cp', value: 900 }, pv: ['d1d5', 'e8e7'] }]),
      [positionKey(m.fenAfter)]: analysis(m.fenAfter, [{ score: { type: 'cp', value: 600 }, pv: ['d5f4', 'e2e3'] }]),
    });
    const e = explainMistake(reviewMoves(g.startFen, g.moves, l)[0]!, g.moves);
    expect(e.theme).toBe('chance-perdida');
    expect(e.why).toContain('Você deixou passar uma chance: Dxd5 (dama captura o cavalo em d5) ganhava 3 pontos de material.');
  });

  it('mate perdido também é chance perdida', () => {
    const g = parsePgn('[SetUp "1"]\n[FEN "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 30"]\n\n30. Ra2');
    const m = g.moves[0];
    const l = lookupFor({
      [positionKey(m.fenBefore)]: analysis(m.fenBefore, [{ score: { type: 'mate', value: 1 }, pv: ['a1a8'] }]),
      [positionKey(m.fenAfter)]: analysis(m.fenAfter, [{ score: { type: 'cp', value: 500 }, pv: ['g8f8'] }]),
    });
    const e = explainMistake(reviewMoves(g.startFen, g.moves, l)[0]!, g.moves);
    expect(e.theme).toBe('chance-perdida');
    expect(e.why).toContain('xeque-mate em 1');
  });

  it('dama cedo = princípios de abertura; bispo atacado por peão = peça sem defesa', () => {
    const g = parsePgn('1. e4 e5 2. Qh5 Nc6');
    const qh5 = g.moves[2];
    const l = lookupFor({
      [positionKey(qh5.fenBefore)]: analysis(qh5.fenBefore, [{ score: { type: 'cp', value: 40 }, pv: ['g1f3'] }]),
      [positionKey(qh5.fenAfter)]: analysis(qh5.fenAfter, [{ score: { type: 'cp', value: -150 }, pv: ['b8c6', 'f1c4'] }]),
    });
    expect(explainMistake(reviewMoves(g.startFen, g.moves, l)[2]!, g.moves).theme).toBe('abertura');

    const g2 = parsePgn('1. e4 d5 2. exd5 e5 3. Nc3 Bd6 4. Nf3 Nf6 5. Bc4 Nbd7 6. d4 O-O 7. O-O a6 8. Bb5');
    const bb5 = g2.moves[14];
    const l2 = lookupFor({
      [positionKey(bb5.fenBefore)]: analysis(bb5.fenBefore, [{ score: { type: 'cp', value: 40 }, pv: ['f1e1'] }]),
      [positionKey(bb5.fenAfter)]: analysis(bb5.fenAfter, [{ score: { type: 'cp', value: -300 }, pv: ['a6b5', 'c3b5', 'e5d4'] }]),
    });
    expect(explainMistake(reviewMoves(g2.startFen, g2.moves, l2)[14]!, g2.moves).theme).toBe('pendurada');
  });
});


describe('chance perdida (como o "Miss" do Chess.com)', () => {
  it('não capturar a peça de graça vira "chance perdida", não "erro"', () => {
    const g = parsePgn('[SetUp "1"]\n[FEN "4k3/8/8/3n4/8/8/8/3QK3 w - - 0 30"]\n\n30. Ke2');
    const m = g.moves[0];
    const l = lookupFor({
      [positionKey(m.fenBefore)]: analysis(m.fenBefore, [{ score: { type: 'cp', value: 900 }, pv: ['d1d5', 'e8e7'] }]),
      [positionKey(m.fenAfter)]: analysis(m.fenAfter, [{ score: { type: 'cp', value: 150 }, pv: ['d5f4', 'e2e3'] }]),
    });
    const r = reviewMoves(g.startFen, g.moves, l)[0]!;
    expect(r.cls).toBe('chance-perdida');
    expect(explainMistake(r, g.moves).what).toBe('30. Re2 foi uma chance perdida.');
  });

  it('não dar o mate também é chance perdida', () => {
    const g = parsePgn('[SetUp "1"]\n[FEN "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 30"]\n\n30. Ra2');
    const m = g.moves[0];
    const l = lookupFor({
      [positionKey(m.fenBefore)]: analysis(m.fenBefore, [{ score: { type: 'mate', value: 1 }, pv: ['a1a8'] }]),
      [positionKey(m.fenAfter)]: analysis(m.fenAfter, [{ score: { type: 'cp', value: 50 }, pv: ['g8f8'] }]),
    });
    expect(reviewMoves(g.startFen, g.moves, l)[0]!.cls).toBe('chance-perdida');
  });

  it('erro comum (entregar a peça) continua sendo erro/capivarada', () => {
    const kf6 = game.moves[KF6];
    const l = lookupFor({
      [positionKey(kf6.fenBefore)]: analysis(kf6.fenBefore, [{ score: { type: 'cp', value: -431 }, pv: ['g5b5', 'f4f3'] }]),
      [positionKey(kf6.fenAfter)]: analysis(kf6.fenAfter, [{ score: { type: 'cp', value: 540 }, pv: ['c4c6', 'f6e7', 'f4g5'] }]),
    });
    expect(reviewMoves(game.startFen, game.moves, l)[KF6]!.cls).toBe('capivarada');
  });
});

describe('chance perdida com a resposta escondida (tabuleiro livre)', () => {
  it('mostra a explicação completa: o lance perdido não revela a resposta do adversário', () => {
    const g = parsePgn('[SetUp "1"]\n[FEN "4k3/8/8/3n4/8/8/8/3QK3 w - - 0 30"]\n\n30. Ke2');
    const m = g.moves[0];
    const l = lookupFor({
      [positionKey(m.fenBefore)]: analysis(m.fenBefore, [{ score: { type: 'cp', value: 900 }, pv: ['d1d5', 'e8e7'] }]),
      [positionKey(m.fenAfter)]: analysis(m.fenAfter, [{ score: { type: 'cp', value: 150 }, pv: ['d5f4', 'e2e3'] }]),
    });
    const e = explainMistake(reviewMoves(g.startFen, g.moves, l)[0]!, g.moves, { hideReply: true });
    expect(e.why).toContain('Você deixou passar uma chance: Dxd5');
  });
});

describe('chance perdida pela regra do erro do adversário', () => {
  it('1.e4 e5 2.Nf3 Qg5?? 3.d3: as brancas não pegaram a dama', () => {
    const g = parsePgn('1. e4 e5 2. Nf3 Qg5 3. d3');
    const [, , nf3, qg5, d3] = g.moves;
    const l = lookupFor({
      [positionKey(nf3.fenAfter)]: analysis(nf3.fenAfter, [{ score: { type: 'cp', value: 40 }, pv: ['b8c6'] }]),
      [positionKey(qg5.fenAfter)]: analysis(qg5.fenAfter, [{ score: { type: 'cp', value: 900 }, pv: ['f3g5'] }]),
      // linha qualquer depois de 3.d3 (o motor varia com a profundidade): a regra não depende dela
      [positionKey(d3.fenAfter)]: analysis(d3.fenAfter, [{ score: { type: 'cp', value: 150 }, pv: ['g5g6', 'f3e5'] }]),
    });
    const r = reviewMoves(g.startFen, g.moves, l)[4]!;
    expect(r.cls).toBe('chance-perdida');
    const e = explainMistake(r, g.moves, { hideReply: true });
    // Fala da chance perdida (Cxg5) e não é o texto genérico escondido
    expect(e.why).toContain('Cxg5 (cavalo captura a dama em g5)');
    expect(e.why).not.toMatch(/resposta forte/);
  });

  it('se o lance afunda abaixo de onde estava antes do erro do adversário, é capivarada', () => {
    const g = parsePgn('1. e4 e5 2. Nf3 Qg5 3. d3');
    const [, , nf3, qg5, d3] = g.moves;
    const l = lookupFor({
      [positionKey(nf3.fenAfter)]: analysis(nf3.fenAfter, [{ score: { type: 'cp', value: 40 }, pv: ['b8c6'] }]),
      [positionKey(qg5.fenAfter)]: analysis(qg5.fenAfter, [{ score: { type: 'cp', value: 900 }, pv: ['f3g5'] }]),
      [positionKey(d3.fenAfter)]: analysis(d3.fenAfter, [{ score: { type: 'cp', value: -600 }, pv: ['g5c1'] }]),
    });
    expect(reviewMoves(g.startFen, g.moves, l)[4]!.cls).toBe('capivarada');
  });
});

describe('texto da chance perdida sem tema de material', () => {
  it('usa a frase do erro do adversário não aproveitado', () => {
    const g = parsePgn('1. e4 e5 2. Nf3 Qg5 3. d3');
    const [, , nf3, qg5, d3] = g.moves;
    const l = lookupFor({
      [positionKey(nf3.fenAfter)]: analysis(nf3.fenAfter, [{ score: { type: 'cp', value: 40 }, pv: ['b8c6'] }]),
      // melhor lance sem ganho de material na linha (ex.: vantagem posicional grande)
      [positionKey(qg5.fenAfter)]: analysis(qg5.fenAfter, [{ score: { type: 'cp', value: 600 }, pv: ['h2h4'] }]),
      [positionKey(d3.fenAfter)]: analysis(d3.fenAfter, [{ score: { type: 'cp', value: 60 }, pv: ['g5g6'] }]),
    });
    const r = reviewMoves(g.startFen, g.moves, l)[4]!;
    expect(r.cls).toBe('chance-perdida');
    expect(explainMistake(r, g.moves).why).toMatch(/^O adversário tinha acabado de errar, e você não aproveitou: h4/);
  });
});
