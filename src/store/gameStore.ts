import { create } from 'zustand';
import { movesFromSans, parsePgn, PgnError, START_FEN, tryMove, type PlyRecord } from '../lib/game';
import { savedPlayerColor } from '../coach/gameSummary';
import { newGameId, type SavedGame } from './persistence';
import { useClock } from './clockStore';

export type Mode = 'livre' | 'pgn' | 'computador' | 'exercicio' | 'puzzle';

interface GameState {
  /** Identificador da partida (para salvar no IndexedDB). */
  gameId: string;
  createdAt: number;
  mode: Mode;
  startFen: string;
  moves: PlyRecord[];
  headers: Record<string, string>;
  /** Quantos lances estão aplicados na posição exibida (0 = posição inicial). */
  cursor: number;
  orientation: 'white' | 'black';
  /** Dicas usadas nesta partida (para medir a evolução). */
  hintsUsed: number;
  /** Dicas reveladas por nível: [nível 1, nível 2, nível 3]. */
  hintsByLevel: [number, number, number];
  countHint: (level: number) => void;
  /** Modo treino: lance jogado aguardando confirmação (cursor da posição depois do lance). */
  pendingPly: number | null;
  setPending: (ply: number | null) => void;
  /** Partida contra o computador: cor do computador e nível (1–8). */
  bot: { color: 'w' | 'b'; level: number } | null;
  /** Lado que desistiu (se houver). */
  resigned: 'w' | 'b' | null;
  startComputerGame: (playerColor: 'w' | 'b', level: number, startFen?: string, lesson?: string) => void;
  /** Lição de final em andamento (id) e resultado dela. */
  lesson: string | null;
  lessonResult: { state: 'sucesso' | 'falhou'; reason: string } | null;
  setLessonResult: (r: { state: 'sucesso' | 'falhou'; reason: string } | null) => void;
  /** Carrega um puzzle (posição antes do lance do adversário). */
  startPuzzle: (fen: string, playerColor: 'w' | 'b') => void;
  /** Carrega a posição de um exercício "Meus erros" (o jogador joga um lance). */
  startExercise: (fen: string, color: 'w' | 'b') => void;
  /** Volta o último lance do jogador (e a resposta do computador). */
  takeback: () => void;
  resign: () => void;
  /** Tabuleiro livre: registra a desistência de um dos lados. */
  resignSide: (c: 'w' | 'b') => void;
  /** Desfaz a desistência registrada (clique por engano). */
  unresign: () => void;

  /** Joga um lance na posição atual. Se o cursor não está no fim, descarta os lances seguintes. */
  playMove: (move: string | { from: string; to: string; promotion?: string }) => PlyRecord | null;
  goTo: (ply: number) => void;
  next: () => void;
  prev: () => void;
  first: () => void;
  last: () => void;
  undo: () => void;
  flip: () => void;
  newGame: (mode?: Mode, startFen?: string) => void;
  /** Retorna mensagem de erro em PT-BR ou null em caso de sucesso. */
  importPgn: (text: string) => string | null;
  /** Reabre uma partida salva. Retorna false se os lances não puderem ser reconstruídos. */
  loadSaved: (g: SavedGame) => boolean;
}

export const useGame = create<GameState>((set, get) => ({
  gameId: newGameId(),
  createdAt: Date.now(),
  mode: 'livre',
  startFen: START_FEN,
  moves: [],
  headers: {},
  cursor: 0,
  orientation: 'white',
  hintsUsed: 0,
  hintsByLevel: [0, 0, 0],
  countHint: (level) =>
    set((s) => {
      const by = [...s.hintsByLevel] as [number, number, number];
      by[Math.max(0, Math.min(2, level - 1))]++;
      return { hintsUsed: s.hintsUsed + 1, hintsByLevel: by };
    }),
  pendingPly: null,
  setPending: (pendingPly) => set({ pendingPly }),
  bot: null,
  resigned: null,
  lesson: null,
  lessonResult: null,
  setLessonResult: (lessonResult) => set({ lessonResult }),
  startPuzzle: (fen, playerColor) =>
    set({
      gameId: newGameId(),
      createdAt: Date.now(),
      mode: 'puzzle',
      startFen: fen,
      moves: [],
      cursor: 0,
      headers: {},
      bot: null,
      resigned: null,
      lesson: null,
      lessonResult: null,
      pendingPly: null,
      hintsUsed: 0,
      hintsByLevel: [0, 0, 0],
      orientation: playerColor === 'w' ? 'white' : 'black',
    }),
  startComputerGame: (playerColor, level, startFen = START_FEN, lesson) =>
    set({
      gameId: newGameId(),
      createdAt: Date.now(),
      mode: 'computador',
      lesson: lesson ?? null,
      lessonResult: null,
      startFen,
      moves: [],
      cursor: 0,
      hintsUsed: 0,
      hintsByLevel: [0, 0, 0],
      pendingPly: null,
      resigned: null,
      orientation: playerColor === 'w' ? 'white' : 'black',
      bot: { color: playerColor === 'w' ? 'b' : 'w', level },
      headers: {
        Event: 'Tutor de Xadrez — treino contra o computador',
        Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
        White: playerColor === 'w' ? 'Você' : `Computador (nível ${level})`,
        Black: playerColor === 'b' ? 'Você' : `Computador (nível ${level})`,
      },
    }),
  startExercise: (fen, color) =>
    set({
      gameId: newGameId(),
      createdAt: Date.now(),
      mode: 'exercicio',
      lesson: null,
      lessonResult: null,
      startFen: fen,
      moves: [],
      cursor: 0,
      headers: {},
      bot: null,
      resigned: null,
      pendingPly: null,
      orientation: color === 'w' ? 'white' : 'black',
    }),
  takeback: () =>
    set((s) => {
      if (!s.bot) return s;
      let moves = s.moves;
      // Remove lances até remover um lance do jogador e voltar à vez dele
      const player = s.bot.color === 'w' ? 'b' : 'w';
      let removedPlayer = false;
      while (moves.length && (!removedPlayer || moves[moves.length - 1].color === player)) {
        const last = moves[moves.length - 1];
        if (last.color === player) {
          if (removedPlayer) break;
          removedPlayer = true;
        }
        moves = moves.slice(0, -1);
      }
      return { moves, cursor: moves.length, pendingPly: null, resigned: null };
    }),
  resignSide: (c) => set((s) => ({ resigned: c, pendingPly: null, headers: { ...s.headers, Result: c === 'w' ? '0-1' : '1-0' } })),
  unresign: () =>
    set((s) => {
      const headers = { ...s.headers };
      delete headers.Result;
      return { resigned: null, headers };
    }),
  resign: () =>
    set((s) => (s.bot ? { resigned: s.bot.color === 'w' ? 'b' : 'w', headers: { ...s.headers, Result: s.bot.color === 'w' ? '1-0' : '0-1' } } : s)),

  playMove: (move) => {
    const { moves, cursor, startFen } = get();
    const fen = cursor === 0 ? startFen : moves[cursor - 1].fenAfter;
    const rec = tryMove(fen, move);
    if (!rec) return null;
    const kept = moves.slice(0, cursor);
    set({ moves: [...kept, rec], cursor: cursor + 1 });
    return rec;
  },
  goTo: (ply) => set((s) => ({ cursor: Math.max(0, Math.min(ply, s.moves.length)), pendingPly: null })),
  next: () => get().goTo(get().cursor + 1),
  prev: () => get().goTo(get().cursor - 1),
  first: () => get().goTo(0),
  last: () => get().goTo(get().moves.length),
  undo: () =>
    set((s) => {
      if (s.moves.length === 0) return s;
      const moves = s.moves.slice(0, -1);
      return { moves, cursor: Math.min(s.cursor, moves.length), pendingPly: null };
    }),
  flip: () => set((s) => ({ orientation: s.orientation === 'white' ? 'black' : 'white' })),
  newGame: (mode = 'livre', startFen = START_FEN) =>
    set({
      gameId: newGameId(),
      createdAt: Date.now(),
      lesson: null,
      lessonResult: null,
      bot: null,
      resigned: null, mode, startFen, moves: [], headers: {}, cursor: 0, hintsUsed: 0, hintsByLevel: [0, 0, 0], pendingPly: null }),
  loadSaved: (g) => {
    const moves = movesFromSans(g.startFen, g.sans);
    if (!moves) return false;
    useClock.setState({ gameId: g.id, clock: g.clock ?? null });
    set({
      lesson: null,
      lessonResult: null,
      gameId: g.id,
      createdAt: g.createdAt,
      mode: g.mode,
      startFen: g.startFen,
      moves,
      cursor: moves.length,
      headers: g.headers,
      bot: g.bot,
      resigned: g.resigned,
      hintsUsed: g.hintsUsed,
      hintsByLevel: g.hintsByLevel,
      pendingPly: null,
      orientation: savedPlayerColor(g) === 'w' ? 'white' : 'black',
    });
    return true;
  },
  importPgn: (text) => {
    try {
      const g = parsePgn(text);
      set({ gameId: newGameId(), createdAt: Date.now(), lesson: null, lessonResult: null, bot: null, resigned: null, mode: 'pgn', startFen: g.startFen, moves: g.moves, headers: g.headers, cursor: 0, hintsUsed: 0, hintsByLevel: [0, 0, 0], pendingPly: null });
      return null;
    } catch (e) {
      return e instanceof PgnError ? e.message : 'Erro inesperado ao importar o PGN.';
    }
  },
}));

/** FEN da posição exibida no tabuleiro. */
export function selectFen(s: Pick<GameState, 'moves' | 'cursor' | 'startFen'>): string {
  return s.cursor === 0 ? s.startFen : s.moves[s.cursor - 1].fenAfter;
}

/** Último lance aplicado na posição exibida (ou null). */
export function selectLastMove(s: Pick<GameState, 'moves' | 'cursor'>): PlyRecord | null {
  return s.cursor === 0 ? null : s.moves[s.cursor - 1];
}
