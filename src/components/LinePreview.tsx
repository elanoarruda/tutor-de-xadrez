import { useEffect, useMemo, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess, type Square } from 'chess.js';
import { sanPt } from '../lib/notation';

interface Step {
  fen: string;
  from: string;
  to: string;
  san: string;
  white: boolean;
  num: number;
}

/** Percorre a linha UCI a partir da FEN e devolve a posição depois de cada lance. */
export function lineSteps(fen: string, pv: string[]): Step[] {
  const c = new Chess(fen);
  const out: Step[] = [];
  for (const uci of pv) {
    const white = c.turn() === 'w';
    const num = c.moveNumber();
    try {
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      out.push({ fen: c.fen(), from: m.from, to: m.to, san: m.san, white, num });
    } catch {
      break;
    }
  }
  return out;
}

const PLAY_MS = 1100;

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d={d} /></svg>
);
const I = {
  first: 'M6 5h2v14H6zM19 5v14L9 12z',
  prev: 'M17 5v14L6 12z',
  next: 'M7 5v14l11-7z',
  play: 'M8 5v14l11-7z',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  replay: 'M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z',
};

/**
 * Mini tabuleiro com a continuação provável: mostra lance a lance, com seta e casas marcadas,
 * para o jogador visualizar a ideia em vez de só ler a notação.
 */
export default function LinePreview({
  fen,
  pv,
  orientation = 'white',
}: {
  fen: string;
  pv: string[];
  orientation?: 'white' | 'black';
}) {
  const steps = useMemo(() => lineSteps(fen, pv), [fen, pv.join(' ')]);
  const [idx, setIdx] = useState(0); // 0 = posição atual; k = depois do k-ésimo lance
  const [playing, setPlaying] = useState(false);
  const key = `${fen}|${pv.join(' ')}`;

  // Nova linha (o motor refinou ou a posição mudou): volta ao começo
  useEffect(() => {
    setIdx(0);
    setPlaying(false);
  }, [key]);

  useEffect(() => {
    if (!playing) return;
    if (idx >= steps.length) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setIdx((i) => i + 1), PLAY_MS);
    return () => clearTimeout(t);
  }, [playing, idx, steps.length]);

  if (steps.length < 2) return null;
  const cur = idx > 0 ? steps[idx - 1] : null;
  const next = steps[idx];
  const position = cur ? cur.fen : fen;
  // Lance já feito: casas marcadas; próximo lance: seta tracejada (cor de quem joga)
  const squareStyles: Record<string, React.CSSProperties> = {};
  if (cur) {
    squareStyles[cur.from] = { backgroundColor: 'rgba(250, 204, 21, 0.45)' };
    squareStyles[cur.to] = { backgroundColor: 'rgba(250, 204, 21, 0.6)' };
  }
  const arrows: [Square, Square, string][] = next
    ? [[next.from as Square, next.to as Square, next.white ? 'rgba(22, 163, 74, 0.85)' : 'rgba(37, 99, 235, 0.85)']]
    : [];

  const btn =
    'flex flex-1 items-center justify-center rounded-md bg-stone-200 py-1.5 text-stone-700 hover:bg-stone-300 active:scale-95 disabled:opacity-40 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700';
  const playBtn =
    'flex flex-[1.5] items-center justify-center rounded-md bg-emerald-600 py-1.5 text-white hover:bg-emerald-700 active:scale-95';
  const done = idx >= steps.length;

  return (
    <div className="mt-1 flex gap-3 rounded-lg bg-white/50 p-2 dark:bg-stone-900/40" aria-label="Continuação provável no mini tabuleiro">
      <div className="w-36 shrink-0 sm:w-44">
        <Chessboard
          id="mini-linha"
          position={position}
          boardOrientation={orientation}
          arePiecesDraggable={false}
          customSquareStyles={squareStyles}
          customArrows={arrows}
          customDarkSquareStyle={{ backgroundColor: '#b58863' }}
          customLightSquareStyle={{ backgroundColor: '#f0d9b5' }}
          customBoardStyle={{ borderRadius: '4px' }}
          animationDuration={250}
          showBoardNotation={false}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide opacity-70">Continuação provável</p>
        <ol className="flex flex-wrap gap-1 text-sm">
          {steps.map((s, i) => (
            <li key={i}>
              <button
                onClick={() => {
                  setPlaying(false);
                  setIdx(i + 1);
                }}
                aria-current={idx === i + 1 ? 'step' : undefined}
                className={`rounded px-1.5 py-0.5 ${
                  idx === i + 1
                    ? 'bg-emerald-600 font-semibold text-white'
                    : 'hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                {s.white ? `${s.num}. ` : i === 0 ? `${s.num}... ` : ''}
                {sanPt(s.san)}
              </button>
            </li>
          ))}
        </ol>
        <p className="text-xs opacity-80">
          {cur
            ? `${cur.white ? 'Brancas' : 'Pretas'} jogam ${sanPt(cur.san)}.`
            : 'Posição atual. A seta mostra o próximo lance.'}
          {next && cur && ' A seta mostra o próximo.'}
        </p>
        <div className="mt-auto flex gap-1">
          <button className={btn} onClick={() => { setPlaying(false); setIdx(0); }} disabled={idx === 0} aria-label="Voltar ao início">
            <Icon d={I.first} />
          </button>
          <button className={btn} onClick={() => { setPlaying(false); setIdx((i) => i - 1); }} disabled={idx === 0} aria-label="Lance anterior">
            <Icon d={I.prev} />
          </button>
          <button
            className={playBtn}
            onClick={() => {
              if (done) setIdx(0);
              setPlaying((p) => !p);
            }}
            aria-label={playing ? 'Pausar' : done ? 'Ver de novo' : 'Reproduzir a linha'}
          >
            <Icon d={playing ? I.pause : done ? I.replay : I.play} />
          </button>
          <button className={btn} onClick={() => { setPlaying(false); setIdx((i) => i + 1); }} disabled={idx >= steps.length} aria-label="Próximo lance">
            <Icon d={I.next} />
          </button>
        </div>
      </div>
    </div>
  );
}
