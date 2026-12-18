import { useMemo } from "react";
import { Chess } from "chess.js";
import { selectFen, useGame } from "../store/gameStore";

const PIECES = 26;
const COLORS = [
  "#16a34a",
  "#facc15",
  "#3b82f6",
  "#ef4444",
  "#f97316",
  "#a855f7",
];

/** Confete com trajetórias fixas: sai do centro para os lados e cai. */
const CONFETTI = Array.from({ length: PIECES }, (_, i) => {
  const angle = (i / PIECES) * 2 * Math.PI + (i % 3) * 0.4;
  const dist = 26 + ((i * 37) % 22);
  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist * 0.8 - 10,
    r: ((i * 97) % 360) - 180,
    color: COLORS[i % COLORS.length],
    delay: (i % 5) * 0.03,
  };
});

/**
 * Efeito de xeque-mate sobre o tabuleiro: marca o rei que levou mate (#) e o vencedor (coroa).
 * No fim da partida mostra também "Xeque-mate!" e, se quem venceu está do lado de baixo, confete.
 */
export default function MateEffect() {
  const fen = useGame(selectFen);
  const orientation = useGame((s) => s.orientation);
  const atEnd = useGame(
    (s) => s.cursor === s.moves.length && s.moves.length > 0,
  );
  const key = useGame((s) => `${s.gameId}:${s.cursor}`);
  const mate = useMemo(() => {
    const c = new Chess(fen);
    if (!c.isCheckmate()) return null;
    const loser = c.turn();
    const kings = c
      .board()
      .flat()
      .filter((p) => p?.type === "k");
    return {
      loser,
      lost: kings.find((k) => k!.color === loser)!.square,
      won: kings.find((k) => k!.color !== loser)!.square,
    };
  }, [fen]);
  if (!mate) return null;

  const white = orientation === "white";
  const at = (sq: string) => {
    const file = sq.charCodeAt(0) - 97;
    const rank = Number(sq[1]) - 1;
    return {
      left: `${(white ? file : 7 - file) * 12.5}%`,
      top: `${(white ? 7 - rank : rank) * 12.5}%`,
      width: "12.5%",
      height: "12.5%",
    };
  };
  const bottomWon = (mate.loser === "w") !== white;
  const winner = mate.loser === "w" ? "Pretas" : "Brancas";

  return (
    <div
      key={key}
      className="pointer-events-none absolute inset-0 z-20"
      aria-hidden={!atEnd}
    >
      <span className="mate-square absolute" style={at(mate.lost)} />
      <span className="mate-tag mate-lost absolute" style={at(mate.lost)}>
        <span className="bg-red-600">#</span>
      </span>
      <span className="mate-tag mate-won absolute" style={at(mate.won)}>
        <span className="bg-amber-400">👑</span>
      </span>
      {atEnd && (
        <>
          {bottomWon &&
            CONFETTI.map((p, i) => (
              <span
                key={i}
                className="mate-confetti absolute"
                style={{
                  background: p.color,
                  animationDelay: `${0.25 + p.delay}s`,
                  ["--x" as string]: `${p.x}cqw`,
                  ["--y" as string]: `${p.y}cqw`,
                  ["--r" as string]: `${p.r}deg`,
                }}
              />
            ))}
          <div
            role="status"
            className="mate-banner absolute inset-x-0 top-1/2 flex justify-center"
          >
            <div className="rounded-2xl bg-stone-900/85 px-5 py-3 text-center text-white shadow-xl">
              <p className="text-2xl font-extrabold tracking-wide sm:text-3xl">
                Xeque-mate!
              </p>
              <p className="text-sm font-medium text-amber-300">
                {winner} vencem
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
