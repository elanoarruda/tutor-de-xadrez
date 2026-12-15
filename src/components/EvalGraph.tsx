import { useEffect, useRef, useState } from 'react';
import type { MoveReview } from '../coach/review';
import type { PlyRecord } from '../lib/game';
import { moveLabel } from '../lib/game';
import { sanPt } from '../lib/notation';
import { CLASS_INFO } from '../coach/classify';

interface Props {
  /** Chance de vitória das brancas por posição (0 = inicial). */
  series: (number | null)[];
  moves: PlyRecord[];
  reviews: (MoveReview | null)[];
  cursor: number;
  onSelect: (ply: number) => void;
}

const H = 120;
const PAD = 6; // espaço para os marcadores nas bordas

const MARK: Partial<Record<MoveReview['cls'], string>> = {
  erro: '#f97316',
  'chance-perdida': '#f43f5e',
  capivarada: '#dc2626',
};

/**
 * Gráfico de vantagem: área clara = chance das brancas, fundo escuro = pretas.
 * Passe o dedo/mouse para ver o lance; toque/clique para ir até ele.
 */
export default function EvalGraph({ series, moves, reviews, cursor, onSelect }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(320);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(120, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = series.length - 1;
  if (n < 1) return null;
  const x = (i: number) => PAD + (i / n) * (w - 2 * PAD);
  const y = (v: number) => H - (v / 100) * H;

  // Pontos conhecidos (posições ainda não analisadas são puladas)
  const pts = series.map((v, i) => (v === null ? null : ([x(i), y(v)] as const))).filter(Boolean) as (readonly [number, number])[];
  const line = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join('');
  const area = pts.length ? `${line}L${pts[pts.length - 1][0].toFixed(1)},${H}L${pts[0][0].toFixed(1)},${H}Z` : '';

  const plyAt = (clientX: number) => {
    const rect = ref.current!.getBoundingClientRect();
    const i = Math.round(((clientX - rect.left - PAD) / (w - 2 * PAD)) * n);
    return Math.max(0, Math.min(n, i));
  };

  const shown = hover ?? null;
  const tipMove = shown && shown > 0 ? moves[shown - 1] : null;
  const tipVal = shown !== null ? series[shown] : null;
  const tipReview = shown && shown > 0 ? reviews[shown - 1] : null;

  return (
    <div className="relative" ref={ref}>
      <svg
        width={w}
        height={H}
        className="block cursor-crosshair touch-pan-y rounded-md"
        role="img"
        aria-label="Gráfico da vantagem ao longo da partida"
        onPointerMove={(e) => setHover(plyAt(e.clientX))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => onSelect(plyAt(e.clientX))}
      >
        <rect width={w} height={H} fill="#44403c" />
        {area && <path d={area} fill="#f5f5f4" />}
        <line x1={0} x2={w} y1={H / 2} y2={H / 2} stroke="#a8a29e" strokeWidth={1} strokeDasharray="3 3" />
        {line && <path d={line} fill="none" stroke="#a8a29e" strokeWidth={2} strokeLinejoin="round" />}
        {/* posição atual */}
        <line x1={x(cursor)} x2={x(cursor)} y1={0} y2={H} stroke="#10b981" strokeWidth={2} />
        {/* marcadores de erros graves */}
        {reviews.map((r, i) => {
          const color = r && MARK[r.cls];
          const v = series[i + 1];
          if (!color || v === null) return null;
          return <circle key={i} cx={x(i + 1)} cy={y(v)} r={4.5} fill={color} stroke="#fafaf9" strokeWidth={2} />;
        })}
        {shown !== null && <line x1={x(shown)} x2={x(shown)} y1={0} y2={H} stroke="#78716c" strokeWidth={1} />}
      </svg>
      {shown !== null && (
        <div
          className="pointer-events-none absolute top-1 z-10 rounded-md bg-white px-2 py-1 text-xs whitespace-nowrap shadow-lg dark:bg-stone-800"
          style={{ left: Math.min(Math.max(0, x(shown) - 60), w - 140) }}
        >
          <p className="font-semibold">{tipMove ? moveLabel({ ...tipMove, san: sanPt(tipMove.san) }) : 'Posição inicial'}</p>
          <p className="text-stone-600 dark:text-stone-300">
            {tipVal === null ? 'analisando…' : `Brancas ${Math.round(tipVal)}% · Pretas ${100 - Math.round(tipVal)}%`}
          </p>
          {tipReview && <p className="text-stone-600 dark:text-stone-300">{CLASS_INFO[tipReview.cls].label}</p>}
        </div>
      )}
    </div>
  );
}
