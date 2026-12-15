import { useMemo } from 'react';
import { materialFromFen, type PieceType } from '../lib/material';

// ︎ força a versão "texto" (evita o peão virar emoji em alguns celulares)
const GLYPH: Record<PieceType, string> = { q: '♛︎', r: '♜︎', b: '♝︎', n: '♞︎', p: '♟︎' };

interface Props {
  side: 'w' | 'b';
  name?: string;
  fen: string;
  toMove: boolean;
}

/** Nome do jogador, peças que ele capturou e vantagem de material em pontos. */
export default function PlayerBar({ side, name, fen, toMove }: Props) {
  const m = useMemo(() => materialFromFen(fen), [fen]);
  const captured = m.capturedBy[side];
  const lead = side === 'w' ? m.diff : -m.diff;
  const label = name ?? (side === 'w' ? 'Brancas' : 'Pretas');

  return (
    <div className="flex min-h-7 items-center gap-2 px-1 text-sm">
      <span
        className={`h-3 w-3 shrink-0 rounded-full border border-stone-400 ${side === 'w' ? 'bg-white' : 'bg-stone-900'} ${
          toMove ? 'ring-2 ring-emerald-500 ring-offset-1 ring-offset-stone-100 dark:ring-offset-stone-900' : ''
        }`}
        title={toMove ? 'Vez de jogar' : undefined}
      />
      <span className="truncate font-medium">{label}</span>
      <span
        className={`flex flex-wrap items-center text-base leading-none ${
          side === 'w' ? 'text-stone-900 dark:text-stone-200' : 'text-stone-500 dark:text-stone-400'
        }`}
        aria-label={`Peças capturadas: ${captured.length}`}
      >
        {captured.map((t, i) => (
          <span key={i} className={i > 0 && captured[i - 1] === t ? '-ml-1.5' : 'ml-0.5'}>
            {/* As capturadas são do adversário: brancas capturam peças pretas */}
            <span className={side === 'w' ? '' : 'text-stone-50 [text-shadow:0_0_1px_#000,0_0_1px_#000]'}>{GLYPH[t]}</span>
          </span>
        ))}
      </span>
      {lead > 0 && (
        <span className="ml-auto rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-bold text-emerald-800 tabular-nums dark:bg-emerald-900/50 dark:text-emerald-300">
          +{lead}
        </span>
      )}
    </div>
  );
}
