import { beforeEach, describe, expect, it } from 'vitest';
import { selectFen, useGame } from './gameStore';
import { ACCEPTANCE_PGN } from '../test/fixtures';

describe('gameStore', () => {
  beforeEach(() => useGame.getState().newGame('livre'));

  it('joga lances e navega', () => {
    const s = useGame.getState();
    s.playMove('e4');
    s.playMove('e5');
    expect(useGame.getState().cursor).toBe(2);
    useGame.getState().first();
    expect(selectFen(useGame.getState())).toContain('rnbqkbnr/pppppppp');
    useGame.getState().last();
    expect(useGame.getState().cursor).toBe(2);
  });

  it('jogar a partir do meio descarta os lances seguintes', () => {
    const s = useGame.getState();
    s.playMove('e4');
    s.playMove('e5');
    s.prev();
    useGame.getState().playMove('c5');
    expect(useGame.getState().moves.map((m) => m.san)).toEqual(['e4', 'c5']);
  });

  it('importa PGN e começa na posição inicial', () => {
    expect(useGame.getState().importPgn(ACCEPTANCE_PGN)).toBeNull();
    const st = useGame.getState();
    expect(st.mode).toBe('pgn');
    expect(st.cursor).toBe(0);
    expect(st.moves).toHaveLength(98);
  });

  it('retorna erro sem alterar a partida', () => {
    useGame.getState().playMove('d4');
    expect(useGame.getState().importPgn('lixo')).not.toBeNull();
    expect(useGame.getState().moves).toHaveLength(1);
  });
});

describe('partida contra o computador', () => {
  beforeEach(() => useGame.getState().startComputerGame('w', 3));

  it('configura cor, nível e orientação', () => {
    const s = useGame.getState();
    expect(s.mode).toBe('computador');
    expect(s.bot).toEqual({ color: 'b', level: 3 });
    expect(s.orientation).toBe('white');
    expect(s.headers.White).toBe('Você');
  });

  it('jogar de pretas vira o tabuleiro', () => {
    useGame.getState().startComputerGame('b', 5);
    expect(useGame.getState().orientation).toBe('black');
    expect(useGame.getState().bot?.color).toBe('w');
  });

  it('voltar lance remove a resposta do computador e o lance do jogador', () => {
    const s = useGame.getState();
    s.playMove('e4');
    s.playMove('e5');
    s.playMove('Nf3');
    s.playMove('Nc6');
    useGame.getState().takeback();
    expect(useGame.getState().moves.map((m) => m.san)).toEqual(['e4', 'e5']);
    useGame.getState().playMove('Nf3'); // agora o computador ainda não respondeu
    useGame.getState().takeback();
    expect(useGame.getState().moves.map((m) => m.san)).toEqual(['e4', 'e5']);
  });

  it('desistir registra o resultado', () => {
    useGame.getState().resign();
    expect(useGame.getState().resigned).toBe('w');
    expect(useGame.getState().headers.Result).toBe('0-1');
  });

  it('nova partida livre limpa o computador', () => {
    useGame.getState().newGame('livre');
    expect(useGame.getState().bot).toBeNull();
  });
});

describe('começar de uma posição montada', () => {
  const FEN = '4k3/8/8/8/8/8/8/R3K3 w Q - 0 1';
  it('tabuleiro livre a partir da posição', () => {
    useGame.getState().newGame('livre', FEN);
    const s = useGame.getState();
    expect(s.startFen).toBe(FEN);
    expect(selectFen(s)).toBe(FEN);
    expect(s.playMove('Ra7')?.san).toBe('Ra7');
  });
  it('contra o computador a partir da posição, jogando de pretas', () => {
    useGame.getState().startComputerGame('b', 3, '4k3/8/8/8/8/8/8/R3K3 b Q - 0 1');
    const s = useGame.getState();
    expect(s.startFen).toBe('4k3/8/8/8/8/8/8/R3K3 b Q - 0 1');
    expect(s.bot?.color).toBe('w');
    expect(s.orientation).toBe('black');
    expect(s.lesson).toBeNull();
  });
});

describe('desistência no tabuleiro livre', () => {
  beforeEach(() => useGame.getState().newGame('livre'));
  it('registra quem desistiu e o resultado; dá para retomar', () => {
    const s = useGame.getState();
    s.playMove('e4');
    s.playMove('e5');
    useGame.getState().resignSide('b');
    expect(useGame.getState().resigned).toBe('b');
    expect(useGame.getState().headers.Result).toBe('1-0');
    useGame.getState().unresign();
    expect(useGame.getState().resigned).toBeNull();
    expect(useGame.getState().headers.Result).toBeUndefined();
    useGame.getState().resignSide('w');
    expect(useGame.getState().headers.Result).toBe('0-1');
  });
});
