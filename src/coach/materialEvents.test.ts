import { describe, expect, it } from 'vitest';
import { parsePgn } from '../lib/game';
import { ACCEPTANCE_PGN } from '../test/fixtures';
import { describeMaterialLoss, findMaterialLosses } from './materialEvents';

const game = parsePgn(ACCEPTANCE_PGN);
const label = (i: number) => `${game.moves[i].moveNumber}${game.moves[i].color === 'w' ? '.' : '...'}${game.moves[i].san}`;

describe('findMaterialLosses — partida do critério de aceite', () => {
  const events = findMaterialLosses(game.startFen, game.moves);

  it('encontra a torre de a1 perdida pelas brancas em 24...Bxa1', () => {
    const a1 = events.find((e) => e.square === 'a1');
    expect(a1).toBeDefined();
    expect(a1!.side).toBe('w');
    expect(a1!.piece).toBe('r');
    expect(label(a1!.capturePly)).toBe('24...Bxa1');
    expect(a1!.neverMoved).toBe(true);
  });

  it('atribui a perda aos lances 21–24 das brancas (diagonal aberta por 21...Nxb2)', () => {
    const a1 = events.find((e) => e.square === 'a1')!;
    // A diagonal f6–a1 abriu em duas etapas: peão de b2 capturado e cavalo de d4 que saiu
    expect(a1.openings.map((o) => [label(o.ply), o.square, o.blocker])).toEqual([
      ['21...Nxb2', 'b2', 'p'],
      ['24.Nc6', 'd4', 'n'],
    ]);
    expect(a1.involvedPlies.map(label)).toEqual(['21.Rfd1', '22.Rdb1', '23.Rxb7', '24.Nc6']);
  });

  it('gera texto em português', () => {
    const a1 = events.find((e) => e.square === 'a1')!;
    const d = describeMaterialLoss(a1, game.moves);
    expect(d.title).toBe('As brancas perderam a torre de a1 em 24... Bxa1');
    expect(d.steps.join(' ')).toContain('21... Cxb2 capturou o peão de b2, que bloqueava o caminho até a1');
    expect(d.steps.join(' ')).toContain('24. Cc6 tirou o cavalo de d4');
    expect(d.steps.join(' ')).toContain('21. Tfd1, 22. Tdb1, 23. Txb7, 24. Cc6');
  });

  it('trocas equilibradas não contam', () => {
    const squares = events.map((e) => `${label(e.capturePly)}`);
    expect(squares).not.toContain('6.Qxf3'); // 5...Bxf3 6.Qxf3
    expect(squares).not.toContain('12.Nxb5'); // 11...Nxb5 12.Nxb5
    expect(squares).not.toContain('20.Nxd4'); // 19.Qxd4 Qxd4 20.Nxd4
    expect(squares).not.toContain('28...gxf5'); // 28.Rxc4 gxf5
  });

  it('a explicação começa quando a peça chegou à casa', () => {
    const c4 = events.find((e) => e.square === 'c4' && e.side === 'b')!;
    expect(c4.openings).toEqual([]);
    expect(c4.involvedPlies.map(label)).toEqual(['36...Rc4']);
    expect(describeMaterialLoss(c4, game.moves).steps[0]).toContain('36... Tc4 levou a torre para uma casa atacada');
  });

  it('a torre de g5 perdida pelas pretas em 40.Kxg5 também aparece', () => {
    expect(events.some((e) => e.square === 'g5' && e.side === 'b' && e.piece === 'r')).toBe(true);
  });
});
