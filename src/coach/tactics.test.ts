import { describe, expect, it } from 'vitest';
import { attackersOf, parseBoard } from './attacks';
import { hangingPieces, lineTactics, moveTactics } from './tactics';

const themes = (fen: string, uci: string) => moveTactics(fen, uci).map((t) => t.theme);

describe('mapa de ataques', () => {
  it('conta atacantes e defensores', () => {
    const b = parseBoard('4k3/8/8/3n4/8/8/8/3QK3 w - - 0 1');
    expect(attackersOf(b, 'd5', 'w')).toEqual(['d1']);
    expect(attackersOf(b, 'd5', 'b')).toEqual([]);
  });
});

describe('peça pendurada', () => {
  it('atacada e sem defesa', () => {
    expect(hangingPieces(parseBoard('4k3/8/8/3n4/8/8/8/3QK3 w - - 0 1'), 'b')).toEqual(['d5']);
  });
  it('defendida por peão: não está pendurada', () => {
    expect(hangingPieces(parseBoard('4k3/8/4p3/3n4/8/8/8/3QK3 w - - 0 1'), 'b')).toEqual([]);
  });
  it('atacada por peça de menor valor mesmo defendida', () => {
    // Dama preta em d5 defendida pelo peão e6, mas atacada pelo cavalo de c3
    expect(hangingPieces(parseBoard('4k3/8/4p3/3q4/8/2N5/8/4K3 w - - 0 1'), 'b')).toEqual(['d5']);
  });
  it('torre de g5 na partida do critério: defendida pelo rei em f6, sem defesa depois de Re7', () => {
    expect(hangingPieces(parseBoard('8/5p2/5k2/p5rp/2R2K2/7P/P4P2/b7 w - - 0 39'), 'b')).not.toContain('g5');
    expect(hangingPieces(parseBoard('8/4kp2/2R5/p5rp/5K2/7P/P4P2/b7 w - - 2 40'), 'b')).toContain('g5');
  });
});

describe('garfo', () => {
  it('garfo de cavalo em c7 (rei e torre)', () => {
    const t = moveTactics('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5c7');
    const fork = t.find((x) => x.theme === 'garfo')!;
    expect(fork.pieceType).toBe('n');
    expect(fork.targets.sort()).toEqual(['a8', 'e8']);
  });
  it('garfo de peão', () => {
    // peão e4-e5 ataca cavalo d6 e bispo f6
    expect(themes('4k3/8/3n1b2/8/4P3/8/8/4K3 w - - 0 1', 'e4e5')).toContain('garfo');
  });
  it('garfo da partida do critério: 16.Nc7+ (rei e torre)', () => {
    // posição depois de 15.Bxe7 Qxe7 (variante do erro 14...Nd7)
    expect(themes('r3k2r/pp1nqppp/8/1N6/3p4/8/PPP2PPP/R3QRK1 w kq - 0 16', 'b5c7')).toContain('garfo');
  });
});

describe('cravada e espeto', () => {
  it('bispo crava o cavalo no rei (absoluta)', () => {
    const lt = lineTactics(parseBoard('4k3/8/2n5/1B6/8/8/8/4K3 w - - 0 1'), 'w');
    expect(lt).toEqual([{ slider: 'b5', front: 'c6', behind: 'e8', kind: 'cravada', absolute: true }]);
  });
  it('lance que cria a cravada', () => {
    expect(themes('4k3/8/2n5/8/8/8/8/3BK3 w - - 0 1', 'd1b5')).toContain('cravada');
  });
  it('espeto: bispo dá xeque e ganha a dama atrás do rei', () => {
    const t = moveTactics('8/5q2/8/3k4/8/8/8/3BK3 w - - 0 1', 'd1b3');
    expect(t.map((x) => x.theme)).toContain('espeto');
    expect(t.find((x) => x.theme === 'espeto')!.behind).toBe('f7');
  });
});

describe('ataque descoberto', () => {
  it('cavalo sai da coluna e a torre dá xeque descoberto', () => {
    const t = moveTactics('4k3/8/8/8/4N3/8/8/4RK2 w - - 0 1', 'e4c5');
    const d = t.find((x) => x.theme === 'descoberto')!;
    expect(d.by).toBe('e1');
    expect(d.targets).toEqual(['e8']);
  });
});

describe('outros temas', () => {
  it('captura de peça sem defesa', () => {
    expect(themes('4k3/8/8/3n4/8/8/8/3QK3 w - - 0 1', 'd1d5')).toContain('captura-livre');
  });
  it('fugir com a peça atacada', () => {
    expect(themes('4k3/8/8/8/8/2n5/8/1R2K3 w - - 0 1', 'b1b7')).toContain('foge');
  });
  it('mate informado pelo motor', () => {
    expect(moveTactics('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8', { givesMate: true })[0].theme).toBe('mate');
  });
});
