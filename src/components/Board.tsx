import { memo, useMemo, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess, type Square } from 'chess.js';
import { selectFen, selectLastMove, useGame } from '../store/gameStore';
import { useUi } from '../store/uiStore';
import CaptureBadge from './CaptureBadge';
import MateEffect from './MateEffect';
import { useExercise } from '../store/exerciseStore';
import { usePuzzles } from '../store/puzzleStore';

type Arrow = [Square, Square, string?];

interface Props {
  /** Setas extras (melhor lance, ameaças...) — usadas nas próximas etapas. */
  arrows?: Arrow[];
  /** Estilos extras por casa (destaques do tutor). */
  highlights?: Record<string, React.CSSProperties>;
  /** Permite mover peças. */
  interactive?: boolean;
}

const LAST_MOVE = { background: 'rgba(250, 204, 21, 0.45)' };
const SELECTED = { background: 'rgba(59, 130, 246, 0.45)' };
const CHECK = { background: 'radial-gradient(circle, rgba(239,68,68,0.9) 0%, rgba(239,68,68,0.4) 45%, transparent 75%)' };
const DOT = { background: 'radial-gradient(circle, rgba(15,23,42,0.35) 22%, transparent 24%)' };
const RING = { background: 'radial-gradient(circle, transparent 58%, rgba(15,23,42,0.35) 60%)' };

const NO_ARROWS: Arrow[] = [];
const NO_HIGHLIGHTS: Record<string, React.CSSProperties> = {};

function Board({ arrows = NO_ARROWS, highlights = NO_HIGHLIGHTS, interactive = true }: Props) {
  const fen = useGame(selectFen);
  const lastMove = useGame(selectLastMove);
  const orientation = useGame((s) => s.orientation);
  const rawPlayMove = useGame((s) => s.playMove);
  const pending = useGame((s) => s.pendingPly !== null);
  const bot = useGame((s) => s.bot);
  const resigned = useGame((s) => s.resigned);
  if (pending || resigned) interactive = false;
  if (bot && fen.split(' ')[1] === bot.color) interactive = false;
  const exStatus = useExercise((s) => s.status);
  const mode = useGame((s) => s.mode);
  const movesCount = useGame((s) => s.moves.length);
  if (mode === 'exercicio' && (exStatus !== 'pensando' || movesCount > 0)) interactive = false;
  const pzStatus = usePuzzles((s) => s.status);
  const cursorAtEnd = useGame((s) => s.cursor === s.moves.length);
  const orientationColor = useGame((s) => (s.orientation === 'white' ? 'w' : 'b'));
  if (mode === 'puzzle' && (pzStatus !== 'pensando' || !cursorAtEnd || movesCount === 0 || fen.split(' ')[1] !== orientationColor)) interactive = false;
  // No modo treino, o lance do jogador (lado de baixo) fica pendente até ser confirmado
  const playMove: typeof rawPlayMove = (mv) => {
    const rec = rawPlayMove(mv);
    const g = useGame.getState();
    if (rec && useUi.getState().training && g.mode !== 'pgn' && rec.color === (g.orientation === 'white' ? 'w' : 'b'))
      g.setPending(g.cursor);
    return rec;
  };

  const [selected, setSelected] = useState<Square | null>(null);
  const [promoTo, setPromoTo] = useState<Square | null>(null);

  const chess = useMemo(() => new Chess(fen), [fen]);

  const targets = useMemo(() => {
    if (!selected) return [];
    return chess.moves({ square: selected, verbose: true });
  }, [chess, selected]);

  const squareStyles = useMemo(() => {
    const st: Record<string, React.CSSProperties> = {};
    if (lastMove) {
      st[lastMove.from] = LAST_MOVE;
      st[lastMove.to] = LAST_MOVE;
    }
    if (chess.inCheck()) {
      const king = chess
        .board()
        .flat()
        .find((p) => p && p.type === 'k' && p.color === chess.turn());
      if (king) st[king.square] = CHECK;
    }
    if (selected) st[selected] = SELECTED;
    for (const m of targets) st[m.to] = { ...(st[m.to] ?? {}), ...(m.captured ? RING : DOT) };
    for (const [sq, style] of Object.entries(highlights)) st[sq] = { ...(st[sq] ?? {}), ...style };
    return st;
  }, [lastMove, chess, selected, targets, highlights]);

  function isPromotion(from: Square, to: Square) {
    return chess.moves({ square: from, verbose: true }).some((m) => m.to === to && m.promotion);
  }

  function onDrop(from: Square, to: Square, piece: string) {
    setSelected(null);
    if (!interactive) return false;
    // react-chessboard já trata a promoção por arrastar e passa a peça escolhida (ex.: "wQ").
    const promotion = isPromotion(from, to) ? piece[1].toLowerCase() : undefined;
    return playMove({ from, to, promotion }) !== null;
  }

  function onSquareClick(square: Square) {
    if (!interactive) return;
    if (selected && targets.some((m) => m.to === square)) {
      if (isPromotion(selected, square)) {
        setPromoTo(square);
        return;
      }
      playMove({ from: selected, to: square });
      setSelected(null);
      return;
    }
    const piece = chess.get(square);
    setSelected(piece && piece.color === chess.turn() && square !== selected ? square : null);
  }

  return (
    <div className="relative aspect-square w-full touch-none select-none [container-type:inline-size]">
      <Chessboard
        id="tabuleiro-principal"
        position={fen}
        boardOrientation={orientation}
        onPieceDrop={onDrop}
        onSquareClick={onSquareClick}
        onPieceDragBegin={() => setSelected(null)}
        arePiecesDraggable={interactive}
        isDraggablePiece={({ piece }) => piece[0] === chess.turn()}
        customSquareStyles={squareStyles}
        customArrows={arrows}
        customDarkSquareStyle={{ backgroundColor: '#b58863' }}
        customLightSquareStyle={{ backgroundColor: '#f0d9b5' }}
        customBoardStyle={{ borderRadius: '6px', boxShadow: '0 4px 14px rgba(0,0,0,0.25)' }}
        animationDuration={180}
        showPromotionDialog={promoTo !== null}
        promotionToSquare={promoTo}
        onPromotionPieceSelect={(piece, from, to) => {
          // Clique (diálogo manual): usamos a casa selecionada; arrasto: o componente informa from/to.
          const src = (promoTo ? selected : from) ?? from;
          const dst = promoTo ?? to;
          setPromoTo(null);
          setSelected(null);
          if (!piece || !src || !dst) return false;
          return playMove({ from: src, to: dst, promotion: piece[1].toLowerCase() }) !== null;
        }}
      />
      <MateEffect />
      <CaptureBadge />
    </div>
  );
}

export default memo(Board);
