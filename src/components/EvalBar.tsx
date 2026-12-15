import type { Score } from '../engine/types';
import { formatScore, scoreToWinPercent } from '../engine/winChance';

interface Props {
  score: Score | null;
  orientation: 'white' | 'black';
  /** Esconde o valor (modo treino). */
  hidden?: boolean;
}

/** Barra vertical de avaliação. A parte clara é a chance das brancas. */
export default function EvalBar({ score, orientation, hidden }: Props) {
  const white = hidden || !score ? 50 : scoreToWinPercent(score);
  const whiteAtBottom = orientation === 'white';
  const label = hidden || !score ? '' : formatScore(score);
  const whiteAhead = white >= 50;
  // O texto fica na ponta do lado que está melhor
  const labelAtBottom = whiteAhead === whiteAtBottom;

  return (
    <div
      className="relative w-4 shrink-0 overflow-hidden rounded-sm bg-stone-700 sm:w-6 dark:bg-stone-950"
      role="meter"
      aria-label="Avaliação"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(white)}
      aria-valuetext={label || 'oculta'}
    >
      <div
        className="absolute inset-x-0 bg-stone-100 transition-[height] duration-500 ease-out"
        style={{ height: `${white}%`, [whiteAtBottom ? 'bottom' : 'top']: 0 }}
      />
      <div className="absolute inset-x-0 top-1/2 h-px bg-red-500/60" />
      {label && (
        <span
          className={`absolute inset-x-0 text-center text-[9px] font-bold leading-none sm:text-[11px] ${
            labelAtBottom ? 'bottom-1' : 'top-1'
          } ${whiteAhead ? 'text-stone-800' : 'text-stone-100'}`}
          style={{ writingMode: 'horizontal-tb' }}
        >
          {label.replace('+', '')}
        </span>
      )}
    </div>
  );
}
