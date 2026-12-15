import { useMemo } from 'react';
import { useGame } from '../store/gameStore';
import { useAnalysis } from '../store/analysisStore';
import { useReview } from '../coach/useReview';
import { CLASS_INFO, type MoveClass } from '../coach/classify';
import { explainMistake } from '../coach/explainMistake';
import { annotatedPgn } from '../coach/annotatePgn';
import { describeMaterialLoss } from '../coach/materialEvents';
import { gameResult, moveLabel } from '../lib/game';
import { sanPt } from '../lib/notation';
import EvalGraph from './EvalGraph';
import SpeechControls from './SpeechControls';
import PgnActions from './PgnActions';
import { pgnFilename } from '../lib/clipboard';
import { hideReplyFor } from '../store/suggestions';
import { gameMistakes, summarizeGame } from '../coach/patterns';
import { playerColorOf } from '../coach/gameSummary';
import { THEME_LESSONS } from '../coach/themes';
import ClassBadge from './ClassBadge';

const ORDER: MoveClass[] = ['livro', 'melhor', 'excelente', 'bom', 'imprecisao', 'erro', 'chance-perdida', 'capivarada'];

export default function ReviewTab() {
  const { startFen, moves, headers, cursor, goTo } = useGame();
  const progress = useAnalysis((s) => s.review);
  const { reviews, series, accuracy, materialLosses } = useReview();
  const mode = useGame((s) => s.mode);
  const showBest = useAnalysis((s) => s.showBest);

  const counts = useMemo(() => {
    const c = { w: {} as Record<MoveClass, number>, b: {} as Record<MoveClass, number> };
    for (const r of reviews) if (r) c[r.move.color][r.cls] = (c[r.move.color][r.cls] ?? 0) + 1;
    return c;
  }, [reviews]);

  const bot = useGame((s) => s.bot);
  const orientation = useGame((s) => s.orientation);
  const player = playerColorOf({ bot, orientation });
  const myMistakes = useMemo(() => summarizeGame(gameMistakes(moves, reviews, player)), [moves, reviews, player]);

  const decisive = useMemo(
    () =>
      reviews
        .filter((r): r is NonNullable<typeof r> => !!r && r.loss >= 10)
        .sort((a, b) => b.loss - a.loss)
        .slice(0, 3),
    [reviews],
  );

  if (moves.length === 0)
    return <p className="p-4 text-sm text-stone-500 dark:text-stone-400">Jogue ou importe uma partida para ver a revisão.</p>;

  const running = progress.total > 0 && progress.done < progress.total;
  const resigned = useGame.getState().resigned;
  const pgn = () =>
    annotatedPgn({ startFen, moves, headers }, reviews, gameResult(moves.length ? moves[moves.length - 1].fenAfter : startFen, resigned));


  const fmtAcc = (v: number | null) => (v === null ? '—' : `${v.toFixed(1).replace('.', ',')}%`);

  return (
    <div className="space-y-4 p-4">
      {running && (
        <div aria-live="polite">
          <div className="mb-1 flex justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>Analisando a partida…</span>
            <span className="tabular-nums">
              {progress.done}/{progress.total}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700">
            <div className="h-full bg-emerald-600 transition-[width]" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
          </div>
        </div>
      )}

      <SpeechControls />

      <EvalGraph series={series} moves={moves} reviews={reviews} cursor={cursor} onSelect={goTo} />

      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-stone-500 dark:text-stone-400">
            <th className="text-left font-medium" />
            <th className="w-20 text-center font-medium">Brancas</th>
            <th className="w-20 text-center font-medium">Pretas</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-stone-200 dark:border-stone-700">
            <td className="py-1.5 font-semibold">Precisão</td>
            <td className="text-center text-lg font-bold tabular-nums">{fmtAcc(accuracy.w)}</td>
            <td className="text-center text-lg font-bold tabular-nums">{fmtAcc(accuracy.b)}</td>
          </tr>
          {ORDER.map((c) => (
            <tr key={c}>
              <td className="flex items-center gap-2 py-1">
                <ClassBadge cls={c} /> {CLASS_INFO[c].label}
              </td>
              <td className="text-center tabular-nums">{counts.w[c] ?? 0}</td>
              <td className="text-center tabular-nums">{counts.b[c] ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {!running && (
        <section className="rounded-lg bg-stone-100 p-3 text-sm dark:bg-stone-900">
          <h3 className="mb-1 font-semibold">Seus erros nesta partida ({player === 'w' ? 'brancas' : 'pretas'})</h3>
          {myMistakes.length === 0 ? (
            <p>Nenhuma imprecisão, erro ou capivarada. 👏</p>
          ) : (
            <>
              <ul className="flex flex-wrap gap-1.5">
                {myMistakes.map((m) => (
                  <li key={m.theme} className="rounded-full bg-white px-2.5 py-1 text-xs font-medium shadow-sm dark:bg-stone-800">
                    {m.label} × {m.count}
                  </li>
                ))}
              </ul>
              <p className="mt-2">
                💡 {THEME_LESSONS[myMistakes[0].theme].practice}
              </p>
            </>
          )}
          {!bot && (
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">Você é o lado de baixo do tabuleiro. Gire o tabuleiro se jogou com a outra cor.</p>
          )}
        </section>
      )}

      {decisive.length > 0 && (
        <section>
          <h3 className="mb-2 font-semibold">Momentos decisivos</h3>
          <ol className="space-y-2">
            {decisive.map((r) => {
              const e = explainMistake(r, moves, { hideReply: hideReplyFor(mode, showBest, r.ply, moves.length) });
              return (
                <li key={r.ply}>
                  <button
                    onClick={() => goTo(r.ply)}
                    className={`w-full rounded-lg border p-3 text-left text-sm hover:bg-stone-50 dark:hover:bg-stone-900 ${
                      cursor === r.ply ? 'border-emerald-500' : 'border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      <ClassBadge cls={r.cls} />
                      {moveLabel({ ...r.move, san: sanPt(r.move.san) })}
                      <span className="ml-auto text-xs font-normal text-stone-500 dark:text-stone-400">
                        −{Math.round(r.loss)}% de chance
                      </span>
                    </span>
                    <span className="mt-1 block">{e.why}</span>
                    {e.better && (
                      <span className="mt-1 block">
                        <strong>Alternativa:</strong> {e.better.san}
                        {e.alternatives.length > 0 && ` (ou ${e.alternatives.join(', ')})`}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {materialLosses.length > 0 && (
        <section>
          <h3 className="mb-2 font-semibold">Peças perdidas</h3>
          <ol className="space-y-2">
            {materialLosses.map((ev) => {
              const d = describeMaterialLoss(ev, moves);
              return (
                <li key={ev.capturePly}>
                  <button
                    onClick={() => goTo(ev.capturePly + 1)}
                    className={`w-full rounded-lg border p-3 text-left text-sm hover:bg-stone-50 dark:hover:bg-stone-900 ${
                      cursor === ev.capturePly + 1 ? 'border-emerald-500' : 'border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    <span className="block font-semibold">
                      {ev.side === 'w' ? '♖' : '♜'} {d.title}
                    </span>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                      {d.steps.map((st, k) => (
                        <li key={k}>{st}</li>
                      ))}
                    </ul>
                    <span className="mt-1 block italic text-stone-700 dark:text-stone-300">💡 {d.principle}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <PgnActions getPgn={pgn} filename={pgnFilename(headers)} copyLabel="Copiar PGN anotado" />
    </div>
  );
}
