import { selectLastMove, useGame } from '../store/gameStore';
import { captureValue } from '../lib/material';

/** "+5" que sobe da casa onde uma peça acabou de ser capturada. Verde = você ganhou; vermelho = o adversário. */
export default function CaptureBadge() {
  const move = useGame(selectLastMove);
  const orientation = useGame((s) => s.orientation);
  const cursor = useGame((s) => s.cursor);
  const gameId = useGame((s) => s.gameId);
  const value = captureValue(move?.captured);
  if (!move || !value) return null;
  const file = move.to.charCodeAt(0) - 97;
  const rank = Number(move.to[1]) - 1;
  const white = orientation === 'white';
  const mine = (move.color === 'w') === white;
  return (
    <span
      key={`${gameId}:${cursor}`}
      aria-hidden="true"
      className={`capture-badge pointer-events-none absolute z-20 flex items-center justify-center text-xl font-extrabold text-white sm:text-2xl ${mine ? 'capture-mine' : 'capture-theirs'}`}
      style={{ left: `${(white ? file : 7 - file) * 12.5}%`, top: `${(white ? 7 - rank : rank) * 12.5}%`, width: '12.5%', height: '12.5%' }}
    >
      <span className={`rounded-full px-1.5 leading-tight shadow ${mine ? 'bg-emerald-600' : 'bg-red-600'}`}>+{value}</span>
    </span>
  );
}
