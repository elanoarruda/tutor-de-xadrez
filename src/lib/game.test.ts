import { describe, expect, it } from 'vitest';
import { gameStatus, moveLabel, parsePgn, PgnError, START_FEN, toPgn, tryMove } from './game';
import { ACCEPTANCE_PGN, CHESSCOM_PGN } from '../test/fixtures';

describe('tryMove', () => {
  it('aceita SAN, UCI e objeto', () => {
    expect(tryMove(START_FEN, 'e4')?.uci).toBe('e2e4');
    expect(tryMove(START_FEN, 'g1f3')?.san).toBe('Nf3');
    expect(tryMove(START_FEN, { from: 'd2', to: 'd4' })?.san).toBe('d4');
  });

  it('recusa lance ilegal', () => {
    expect(tryMove(START_FEN, 'e5')).toBeNull();
    expect(tryMove(START_FEN, 'e2e5')).toBeNull();
  });

  it('registra promoção', () => {
    const rec = tryMove('8/P7/8/8/8/8/8/k6K w - - 0 1', 'a7a8q');
    expect(rec?.san).toBe('a8=Q+');
    expect(rec?.promotion).toBe('q');
    expect(rec?.isCheck).toBe(true);
  });
});

describe('parsePgn', () => {
  it('lê a partida do critério de aceite inteira', () => {
    const g = parsePgn(ACCEPTANCE_PGN);
    expect(g.moves).toHaveLength(98); // 49 lances de cada lado
    expect(g.startFen).toBe(START_FEN);
    const kf6 = g.moves[38 * 2 - 1]; // 38...Kf6
    expect(moveLabel(kf6)).toBe('38... Kf6');
    expect(g.moves[g.moves.length - 1].san).toBe('Kg6');
    // Cada lance encadeia corretamente com o anterior
    for (let i = 1; i < g.moves.length; i++) expect(g.moves[i].fenBefore).toBe(g.moves[i - 1].fenAfter);
  });

  it('lê PGN do Chess.com com cabeçalhos e comentários de relógio', () => {
    const g = parsePgn(CHESSCOM_PGN);
    expect(g.moves.map((m) => m.san)).toEqual(['e4', 'e5', 'Bc4', 'd6']);
    expect(g.headers.White).toBe('jogador1');
  });

  it('erra com mensagem em português', () => {
    expect(() => parsePgn('')).toThrow(PgnError);
    expect(() => parsePgn('1. e4 e5 2. Ke3')).toThrow(/Não consegui ler/);
  });

  it('exporta e reimporta o mesmo PGN', () => {
    const g = parsePgn(ACCEPTANCE_PGN);
    const again = parsePgn(toPgn(g, '1-0'));
    expect(again.moves.map((m) => m.san)).toEqual(g.moves.map((m) => m.san));
  });
});

describe('gameStatus', () => {
  it('detecta xeque-mate', () => {
    const fen = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    expect(gameStatus(fen)).toMatch(/vitória das pretas/);
    expect(gameStatus(START_FEN)).toBeNull();
  });
});

describe('cabeçalhos', () => {
  it('ignora valores vazios "?" que o chess.js preenche', () => {
    const g = parsePgn('1. e4 e5');
    expect(g.headers.White).toBeUndefined();
  });
});

import { pgnFromSans } from './game';
import { pgnFilename } from './clipboard';

describe('PGN de partida salva', () => {
  it('reconstrói o PGN a partir dos lances e reimporta igual', () => {
    const pgn = pgnFromSans(START_FEN, ['e4', 'e5', 'Nf3', 'Nc6'], { White: 'Você', Black: 'Computador (nível 3)' }, '*')!;
    expect(pgn).toContain('[White "Você"]');
    expect(pgn).toContain('1. e4 e5 2. Nf3 Nc6 *');
    expect(parsePgn(pgn).moves.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
  });
  it('posição inicial diferente vai no cabeçalho FEN', () => {
    const fen = '8/8/8/3k4/8/8/8/R3K3 w - - 0 1';
    const pgn = pgnFromSans(fen, ['Ra4'], {})!;
    expect(pgn).toContain(`[FEN "${fen}"]`);
    expect(parsePgn(pgn).moves[0].san).toBe('Ra4');
  });
  it('lance inválido: null', () => {
    expect(pgnFromSans(START_FEN, ['e5'], {})).toBeNull();
  });
  it('nome de arquivo sem acentos nem símbolos', () => {
    expect(pgnFilename({ White: 'Você', Black: 'Computador (nível 3)' }, new Date('2026-12-14T12:00:00Z'))).toBe('Voce-x-Computador-nivel-3-2026-12-14.pgn');
  });
});
