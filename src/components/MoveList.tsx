import { useEffect, useRef } from 'react';
import { useGame } from '../store/gameStore';
import type { PlyRecord } from '../lib/game';
import { sanPt } from '../lib/notation';
import { useReview } from '../coach/useReview';
import ClassBadge from './ClassBadge';
import PgnActions from './PgnActions';
import { gameResult, toPgn } from '../lib/game';
import { pgnFilename } from '../lib/clipboard';
import { captureValue } from '../lib/material';

interface Row {
  number: number;
  white?: { ply: number; move: PlyRecord };
  black?: { ply: number; move: PlyRecord };
}

function buildRows(moves: PlyRecord[]): Row[] {
  const rows: Row[] = [];
  moves.forEach((move, i) => {
    const ply = i + 1;
    let row = rows[rows.length - 1];
    if (!row || row.number !== move.moveNumber || (move.color === 'w' && row.white)) {
      row = { number: move.moveNumber };
      rows.push(row);
    }
    row[move.color === 'w' ? 'white' : 'black'] = { ply, move };
  });
  return rows;
}

export default function MoveList() {
  const moves = useGame((s) => s.moves);
  const cursor = useGame((s) => s.cursor);
  const goTo = useGame((s) => s.goTo);
  const { reviews } = useReview();
  const pending = useGame((s) => s.pendingPly);
  const activeRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  // Rola só dentro da lista (scrollIntoView rolaria a página inteira no celular).
  useEffect(() => {
    const list = listRef.current;
    const el = activeRef.current;
    if (!list) return;
    if (!el) {
      list.scrollTop = 0;
      return;
    }
    const top = el.offsetTop; // relativo à <ol> (position: relative)
    if (top < list.scrollTop) list.scrollTop = top - 4;
    else if (top + el.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = top + el.offsetHeight - list.clientHeight + 4;
  }, [cursor]);

  if (moves.length === 0) {
    return (
      <p className="p-4 text-sm text-stone-500 dark:text-stone-400">
        Nenhum lance ainda. Mova uma peça no tabuleiro ou importe um PGN.
      </p>
    );
  }

  const cell = (c?: { ply: number; move: PlyRecord }) =>
    c ? (
      <button
        ref={c.ply === cursor ? activeRef : undefined}
        onClick={() => goTo(c.ply)}
        className={`flex w-full items-center justify-between gap-1 rounded px-2 py-1 text-left font-mono text-sm transition-colors ${
          c.ply === cursor
            ? 'bg-amber-400 font-semibold text-stone-900'
            : 'hover:bg-stone-200 dark:hover:bg-stone-700'
        }`}
      >
        <span>
          {sanPt(c.move.san)}
          {c.move.captured && <span className="ml-1 text-xs opacity-60">+{captureValue(c.move.captured)}</span>}
        </span>
        {reviews[c.ply - 1] && c.ply !== pending && <ClassBadge cls={reviews[c.ply - 1]!.cls} />}
      </button>
    ) : (
      <span className="px-2 py-1 font-mono text-sm text-stone-400">…</span>
    );

  const pgn = () => {
    const g = useGame.getState();
    const result = gameResult(g.moves.length ? g.moves[g.moves.length - 1].fenAfter : g.startFen, g.resigned);
    return toPgn({ startFen: g.startFen, moves: g.moves, headers: result !== '*' ? { ...g.headers, Result: result } : g.headers }, result);
  };

  return (
    <>
    <div className="border-b border-stone-200 p-2 dark:border-stone-700">
      <PgnActions compact getPgn={pgn} filename={pgnFilename(useGame.getState().headers)} />
    </div>
    <ol ref={listRef} className="relative max-h-72 overflow-y-auto p-2 md:max-h-[calc(100vh-22rem)]">
      {buildRows(moves).map((r) => (
        <li key={`${r.number}-${r.white?.ply ?? r.black?.ply}`} className="grid grid-cols-[2.5rem_1fr_1fr] items-center gap-1">
          <span className="text-right font-mono text-xs text-stone-500">{r.number}.</span>
          {cell(r.white)}
          {cell(r.black)}
        </li>
      ))}
    </ol>
    </>
  );
}
