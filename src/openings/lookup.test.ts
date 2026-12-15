import { describe, expect, it } from 'vitest';
import db from './openings.json';
import { findPosition, identifyOpening, type OpeningDb } from './lookup';
import { OPENING_FAMILIES_PT, translateOpening } from './openingNamesPtBR';
import { parsePgn, START_FEN } from '../lib/game';
import { ACCEPTANCE_PGN } from '../test/fixtures';

const DB = db as unknown as OpeningDb;
const game = parsePgn(ACCEPTANCE_PGN);

describe('identifyOpening — partida do critério de aceite', () => {
  const st = identifyOpening(DB, game.startFen, game.moves);

  it('reconhece Abertura do Bispo (brancas) e Defesa Philidor (pretas), C20–C41', () => {
    expect(st.white?.familyPt).toBe('Abertura do Bispo');
    expect(st.white?.en).toBe("Bishop's Opening");
    expect(st.black?.familyPt).toBe('Defesa Philidor');
    expect(st.current?.eco).toBe('C41');
    for (const m of [st.white!, st.black!]) {
      expect(m.eco >= 'C20' && m.eco <= 'C41').toBe(true);
    }
  });

  it('reconhece a transposição 2.Bc4 d6 3.Nf3 = 2.Nf3 d6 3.Bc4 (busca por posição)', () => {
    const viaPhilidor = parsePgn('1. e4 e5 2. Nf3 d6 3. Bc4');
    const a = findPosition(DB, game.moves[4].fenAfter).named; // depois de 3.Nf3
    const b = findPosition(DB, viaPhilidor.moves[4].fenAfter).named;
    expect(a?.en).toBe('Philidor Defense');
    expect(b?.en).toBe(a?.en);
  });

  it('2...d6 não está na base mas não conta como saída (a partida volta à teoria)', () => {
    const at3 = identifyOpening(DB, game.startFen, game.moves, 5);
    expect(at3.leftBookPly).toBeNull();
    expect(st.bookPlies.has(3)).toBe(false); // 2...d6
    expect(st.bookPlies.has(4)).toBe(true); // 3.Nf3
  });

  it('avisa a saída da teoria em 3...Nf6 e mantém o último nome', () => {
    expect(st.leftBookPly).toBe(5);
    expect(game.moves[5].san).toBe('Nf6');
    const later = identifyOpening(DB, game.startFen, game.moves, 30);
    expect(later.current?.en).toBe('Philidor Defense');
    expect(later.inBook).toBe(false);
  });

  it('antes do lance que sai, ainda não avisa', () => {
    expect(identifyOpening(DB, game.startFen, game.moves, 5).leftBookPly).toBeNull();
  });
});

describe('outras aberturas', () => {
  const name = (pgn: string) => identifyOpening(DB, START_FEN, parsePgn(pgn).moves).current;

  it.each([
    ['1. e4 e5 2. Nf3 Nc6 3. Bc4', 'C50', 'Abertura Italiana'],
    ['1. e4 e5 2. Nf3 Nc6 3. Bb5', 'C60', 'Abertura Espanhola (Ruy López)'],
    ['1. e4 c5', 'B20', 'Defesa Siciliana'],
    ['1. e4 c6', 'B10', 'Defesa Caro-Kann'],
    ['1. d4 d5 2. c4', 'D06', 'Gambito da Dama'],
    ['1. d4 Nf6 2. c4 g6 3. Nc3 Bg7', 'E61', 'Defesa Índia do Rei'],
  ])('%s → %s %s', (pgn, eco, pt) => {
    const m = name(pgn)!;
    expect(m.eco).toBe(eco);
    expect(m.familyPt).toBe(pt);
  });

  it('transposição de ordem de lances: 1.Nf3 d5 2.d4 = 1.d4 d5 2.Nf3', () => {
    const a = name('1. Nf3 d5 2. d4');
    const b = name('1. d4 d5 2. Nf3');
    expect(a?.en).toBe(b?.en);
  });

  it('posição fora da base desde o início não quebra', () => {
    const st = identifyOpening(DB, START_FEN, parsePgn('1. a3 h5 2. h4 a5 3. Ra2 Ra6 4. Rh3').moves);
    expect(st.leftBookPly).not.toBeNull();
  });
});

describe('nomes em português', () => {
  it('tem pelo menos 60 famílias traduzidas', () => {
    expect(Object.keys(OPENING_FAMILIES_PT).length).toBeGreaterThanOrEqual(60);
  });

  it('todas as famílias do dicionário existem na base', () => {
    const families = new Set(DB.names.map(([, en]) => en.split(':')[0]));
    for (const f of Object.keys(OPENING_FAMILIES_PT)) expect(families.has(f), f).toBe(true);
  });

  it('traduz família e termos da variante, mantém o inglês', () => {
    const t = translateOpening('Italian Game: Two Knights Defense, Fried Liver Attack');
    expect(t.pt).toBe('Abertura Italiana: Defesa dos Dois Cavalos, Ataque Fígado Frito');
    expect(t.en).toBe('Italian Game: Two Knights Defense, Fried Liver Attack');
    expect(t.side).toBe('b'); // a variante é escolha das pretas
  });

  it('traduz variantes de uma palavra', () => {
    expect(translateOpening('Ruy Lopez: Closed').pt).toBe('Abertura Espanhola (Ruy López): Fechada');
    expect(translateOpening('French Defense: Advance Variation').pt).toBe('Defesa Francesa: Variante do Avanço');
  });

  it('indica o lado: Abertura (brancas) × Defesa (pretas)', () => {
    expect(translateOpening("Bishop's Opening").side).toBe('w');
    expect(translateOpening('Philidor Defense').side).toBe('b');
    expect(translateOpening("Queen's Gambit Declined: Exchange Variation").side).toBe('b');
    expect(translateOpening('London System').side).toBe('w');
  });
});
