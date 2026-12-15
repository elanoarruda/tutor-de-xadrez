import type { PlyRecord } from '../lib/game';
import { positionKey } from '../engine/pv';
import { translateOpening, type OpeningName } from './openingNamesPtBR';

export interface OpeningDb {
  /** [eco, nome em inglês, pgn da linha] */
  names: [string, string, string][];
  /** posição (EPD) → índice em names, ou -1 para posição de passagem sem nome */
  pos: Record<string, number>;
}

export interface OpeningMatch extends OpeningName {
  eco: string;
  /** Linha de referência (PGN) da base. */
  pgn: string;
  /** Índice do lance (0-based) que chegou à posição; -1 = posição inicial. */
  ply: number;
}

export interface OpeningState {
  /** Último nome encontrado até o lance exibido (mantido depois de sair da teoria). */
  current: OpeningMatch | null;
  /** Última abertura das brancas / defesa das pretas encontrada. */
  white: OpeningMatch | null;
  black: OpeningMatch | null;
  /** A posição exibida está na teoria. */
  inBook: boolean;
  /** Índice do primeiro lance fora da teoria (se já aconteceu até o lance exibido). */
  leftBookPly: number | null;
  /** Índices dos lances cuja posição resultante está na base (fase de abertura). */
  bookPlies: Set<number>;
}

/** Busca uma posição na base (por posição, então reconhece transposições). */
export function findPosition(db: OpeningDb, fen: string): { named: OpeningMatch | null; known: boolean } {
  const idx = db.pos[positionKey(fen)];
  if (idx === undefined) return { named: null, known: false };
  if (idx < 0) return { named: null, known: true };
  const [eco, en, pgn] = db.names[idx];
  return { named: { ...translateOpening(en), eco, pgn, ply: -1 }, known: true };
}

/** Quantos meios-lances fora da base ainda aceitamos antes de considerar que a partida saiu da teoria. */
const MAX_GAP = 2;

/**
 * Identifica a abertura ao longo da partida até o lance `cursor` (quantidade de lances aplicados).
 * Uma posição fora da base seguida de transposição de volta (ex.: 2.Bc4 d6 3.Nf3) continua na teoria.
 */
export function identifyOpening(db: OpeningDb, startFen: string, moves: PlyRecord[], cursor = moves.length): OpeningState {
  const bookPlies = new Set<number>();
  let lastBook = -1; // índice do último lance na teoria
  let current: OpeningMatch | null = null;
  let white: OpeningMatch | null = null;
  let black: OpeningMatch | null = null;
  let ended = !findPosition(db, startFen).known && startFen.split(' ')[0] !== 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';

  for (let i = 0; i < moves.length && !ended; i++) {
    const { named, known } = findPosition(db, moves[i].fenAfter);
    if (known) {
      bookPlies.add(i);
      lastBook = i;
      if (named && i < cursor) {
        const m = { ...named, ply: i };
        current = m;
        if (m.side === 'w') white = m;
        else black = m;
      }
    } else if (i - lastBook > MAX_GAP) {
      ended = true;
    }
  }
  // Lances "fora" que ficaram entre posições da teoria não contam como saída
  const leftBookPly = ended || lastBook < moves.length - 1 ? lastBook + 1 : null;
  const inBook = cursor === 0 ? true : bookPlies.has(cursor - 1);
  return {
    current,
    white,
    black,
    inBook,
    leftBookPly: leftBookPly !== null && leftBookPly < cursor && leftBookPly < moves.length ? leftBookPly : null,
    bookPlies,
  };
}
