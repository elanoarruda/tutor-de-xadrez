import { useEffect, useState } from 'react';
import { listGames } from '../store/persistence';
import { findPatterns, MIN_GAMES_FOR_PATTERN, type PatternReport } from '../coach/patterns';
import { THEME_LESSONS } from '../coach/themes';
import { useExercise } from '../store/exerciseStore';
import { usePuzzles } from '../store/puzzleStore';
import { useTraining } from '../store/trainingHub';
import { useReanalysis } from '../store/reanalysis';
import { THEME_TO_PUZZLES } from '../puzzles/puzzle';

const fmt = (n: number) => n.toFixed(1).replace('.', ',');

/** "Seus erros mais comuns": ranking de temas nas últimas partidas + lição do tema principal. */
export default function PatternsCard() {
  const [report, setReport] = useState<PatternReport | null>(null);
  const all = useExercise((s) => s.all);
  const start = useExercise((s) => s.start);
  const tick = useReanalysis((s) => s.tick);

  useEffect(() => {
    listGames()
      .then((gs) => setReport(findPatterns(gs)))
      .catch(() => setReport(null));
  }, [tick]);

  if (!report || report.gamesAnalyzed === 0) return null;
  if (!report.top)
    return (
      <section className="mb-3 rounded-lg bg-emerald-50 p-3 dark:bg-emerald-950/40">
        <h3 className="font-semibold">📊 Seus erros mais comuns</h3>
        <p>Nenhum erro {report.gamesAnalyzed > 1 ? `nas últimas ${report.gamesAnalyzed} partidas analisadas` : "na última partida analisada"}. Excelente! 👏</p>
      </section>
    );

  const top = report.top;
  const lesson = THEME_LESSONS[top.theme];
  const max = report.ranking[0].weight;
  const themed = (all ?? []).filter((e) => e.theme === top.theme && e.kind !== 'abertura').sort((a, b) => a.due - b.due).slice(0, 10);

  return (
    <section className="mb-3 space-y-3 rounded-lg border border-stone-200 p-3 dark:border-stone-700">
      <div>
        <h3 className="font-semibold">📊 Seus erros mais comuns</h3>
        <p className="text-xs text-stone-500 dark:text-stone-400">
          {report.totalMistakes} erro{report.totalMistakes > 1 ? 's' : ''}{' '}
          {report.gamesAnalyzed > 1 ? `nas últimas ${report.gamesAnalyzed} partidas analisadas` : 'na última partida analisada'} (capivaradas pesam mais).
        </p>
      </div>

      <ul className="space-y-1.5" aria-label="Erros por tipo">
        {report.ranking.slice(0, 5).map((t) => (
          <li key={t.theme} className="grid grid-cols-[8.5rem_1fr_auto] items-center gap-2 text-xs">
            <span className="truncate" title={t.label}>
              {t.label}
            </span>
            <span className="h-3 overflow-hidden rounded bg-stone-100 dark:bg-stone-900">
              <span
                className={`block h-full rounded ${t.theme === top.theme ? 'bg-emerald-600' : 'bg-emerald-600/50'}`}
                style={{ width: `${Math.max(6, (t.weight / max) * 100)}%` }}
              />
            </span>
            <span className="tabular-nums text-stone-600 dark:text-stone-300">
              {t.count}× · {t.games} partida{t.games > 1 ? 's' : ''}
            </span>
          </li>
        ))}
      </ul>

      <div className="space-y-1.5 rounded-lg bg-amber-50 p-3 dark:bg-amber-900/30">
        <p className="font-semibold">
          🎯 Seu foco agora: {lesson.label.toLowerCase()}
        </p>
        {report.gamesAnalyzed >= MIN_GAMES_FOR_PATTERN ? (
          <p>
            Você costuma {lesson.habit} — {top.count} vez{top.count > 1 ? 'es' : ''} em {top.games} de {report.gamesAnalyzed} partidas (
            {Math.round(top.share * 100)}% do peso dos seus erros).
          </p>
        ) : (
          <p>
            Até agora, o tipo de erro que mais pesou foi {lesson.habit}. Com {MIN_GAMES_FOR_PATTERN} ou mais partidas analisadas, o app
            mostra se isso é mesmo um padrão.
          </p>
        )}
        <p>{lesson.lesson}</p>
        <p>
          <strong>Para praticar:</strong> {lesson.practice} (pergunta {lesson.checklist} do checklist de pensamento).
        </p>
        {report.trend && (
          <p className="text-xs">
            {report.trend.recent < report.trend.before
              ? `▲ Melhorando: ${fmt(report.trend.recent)} por partida nas mais recentes (antes: ${fmt(report.trend.before)}).`
              : report.trend.recent > report.trend.before
                ? `▼ Aumentou: ${fmt(report.trend.recent)} por partida nas mais recentes (antes: ${fmt(report.trend.before)}).`
                : `→ Estável: ${fmt(report.trend.recent)} por partida.`}
          </p>
        )}
        <div className="mt-1 flex flex-wrap gap-2">
          {themed.length > 0 && (
            <button
              onClick={() => {
                useTraining.getState().close();
                start(themed);
              }}
              className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Treinar esses erros ({themed.length})
            </button>
          )}
          <button
            onClick={async () => {
              if (await usePuzzles.getState().start(THEME_TO_PUZZLES[top.theme], lesson.label)) useTraining.getState().close();
            }}
            className="rounded-lg bg-white px-3 py-2 text-sm font-semibold shadow-sm hover:bg-stone-50 dark:bg-stone-800 dark:hover:bg-stone-700"
          >
            🧩 10 puzzles de {lesson.label.toLowerCase()}
          </button>
        </div>
      </div>
    </section>
  );
}
