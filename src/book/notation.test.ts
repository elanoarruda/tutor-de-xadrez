import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { lineToText, parseLine, tokenize } from './notation';

const START = new Chess().fen();

describe('leitura de lances de livro', () => {
  it('português, com números e anotações', () => {
    const r = parseLine(START, '1.e4 e5 2.Cf3 Cc6 3.Bb5 a6!? 4.Ba4 Cf6 5.O-O Be7 6.Te1 b5 7.Bb3 d6 8.c3 O-O');
    expect(r.lang).toBe('pt');
    expect(r.error).toBeNull();
    expect(r.sans).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3', 'O-O']);
  });

  it('inglês, com xeques, capturas e roque com zeros', () => {
    const r = parseLine(START, '1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#');
    expect(r.lang).toBe('en');
    expect(r.sans.at(-1)).toBe('Nd5#');
    expect(parseLine(START, '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.0-0').sans.at(-1)).toBe('O-O');
  });

  it('R é rei em português e torre em inglês', () => {
    const fen = '4k3/8/8/8/8/8/8/R3K3 w - - 0 1';
    expect(parseLine(fen, '1.Rd1', 'en').sans).toEqual(['Rd1']);
    expect(parseLine(fen, '1.Rd1', 'pt').sans).toEqual(['Kd1']);
  });

  it('figurinhas', () => {
    expect(parseLine(START, '1.e4 e5 2.♘f3 ♞c6 3.♗b5').sans).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']);
  });

  it('ignora variantes e comentários', () => {
    const r = parseLine(START, '1.e4 c5 (1...e5 2.Cf3) 2.Cf3 {o mais comum} d6');
    expect(r.sans).toEqual(['e4', 'c5', 'Nf3', 'd6']);
  });

  it('começa com as pretas: 12...Cf6', () => {
    const c = new Chess();
    for (const m of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']) c.move(m);
    // O diagrama não diz de quem é a vez: a FEN diz "brancas", mas o texto começa com lance das pretas
    const fen = c.fen().replace(' b ', ' w ');
    const r = parseLine(fen, '3...Cf6 4.d3');
    expect(r.sans).toEqual(['Nf6', 'd3']);
    expect(r.fen.split(' ')[1]).toBe('b');
  });

  it('corrige peça ilegível e fileira trocada por letra', () => {
    const r = parseLine(START, '1.e4 e5 2.Cf3 Cc6 3.%b5 a6 4.Ba4 BcS');
    expect(r.sans).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Bc5']);
    expect(r.fixed).toBe(2);
  });

  it('ignora o texto em volta dos lances, como num livro', () => {
    const text = 'As brancas continuam com um plano simples:\n1.e4 e5 2.Cf3 Cc6 3.Bbs\n\ne a posicao esta equilibrada.';
    const r = parseLine(START, text);
    expect(r.sans).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']);
    expect(r.error).toBeNull();
  });

  it('erros típicos da câmera: caractere a mais, zero no roque, l no lugar de 1', () => {
    const r = parseLine(START, '1.e4 e5 2.Cf3 Cc6 3.BbS5 a6 4.Ba4 Cf6 5.0-O Be7 6.Tel b5');
    expect(r.sans).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5']);
    expect(r.error).toBeNull();
  });

  it('avisa quando falta um lance', () => {
    const r = parseLine(START, '1.e4 5 2.Cf3 Cc6');
    expect(r.sans).toEqual(['e4']);
    expect(r.error?.reason).toBe('falta o lance das pretas antes deste');
  });

  it('não troca uma letra de peça válida por outra peça', () => {
    // Não há dama preta: "Dd7" é erro do texto (ou da posição), não pode virar Cd7
    const fen = 'r4rk1/1pp2ppp/p1np1n2/2b1p1B1/2B1P1b1/2NP1N2/PPP2PPP/R2Q1RK1 w - - 0 10';
    const r = parseLine(fen, '10.h3 Bh5 11.Te1 Dd7', 'pt');
    expect(r.sans).toEqual(['h3', 'Bh5', 'Re1']);
    expect(r.error?.token).toBe('Dd7');
  });

  it('para no primeiro lance impossível e diz onde', () => {
    const text = '1.e4 e5 2.Cf3 Cc6 3.Cd5 d6';
    const r = parseLine(START, text);
    expect(r.sans).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
    expect(r.error?.token).toBe('3.Cd5');
    expect(text.slice(r.error!.index, r.error!.index + 5)).toBe('3.Cd5');
  });

  it('promoção', () => {
    const fen = '8/4P1k1/8/8/8/8/6K1/8 w - - 0 1';
    expect(parseLine(fen, '1.e8=D').sans).toEqual([new Chess(fen).move('e8=Q').san]);
    expect(parseLine(fen, '1.e8C', 'pt').sans).toEqual([new Chess(fen).move('e8=N').san]);
    expect(parseLine(fen, '1.e8').sans).toEqual([new Chess(fen).move('e8=Q').san]);
  });

  it('tokenize ignora parênteses aninhados', () => {
    expect(tokenize('1.e4 (1.d4 (1.c4)) e5').map((t) => t.text)).toEqual(['1.e4', 'e5']);
  });

  it('mostra os lances em português', () => {
    expect(lineToText(START, ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Nxe4', 'Re1', 'Nd6', 'Kh1'])).toBe(
      '1. e4 e5 2. Cf3 Cc6 3. Bb5 Cf6 4. O-O Cxe4 5. Te1 Cd6 6. Rh1',
    );
  });
});
