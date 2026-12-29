import { useEffect, useState } from 'react';
import { useTraining, type HubTab } from '../store/trainingHub';
import { useExercise, sessionQueue } from '../store/exerciseStore';
import { usePuzzles } from '../store/puzzleStore';
import { LESSONS } from '../endgames/lessons';
import { loadEndgameProgress, startLesson, useEndgameNotes } from '../endgames/useEndgameCoach';
import { summarizeOpeningDrills } from '../openings/drills';
import { PUZZLE_THEMES_PT, THEME_TO_PUZZLES } from '../puzzles/puzzle';
import { listGames } from '../store/persistence';
import { findPatterns, type PatternReport } from '../coach/patterns';
import { THEME_LESSONS } from '../coach/themes';
import PatternsCard from './PatternsCard';
import ReanalyzeCard from './ReanalyzeCard';
import DailyCard from './DailyCard';
import { chapters, BASIC_LESSONS, type BasicLesson } from '../basics/lessons';
import { TRAP_LESSONS } from '../basics/traps';
import { nextLesson, useBasics } from '../basics/basicsStore';

/** Lista de lições (aba "Básico" e aba "Armadilhas"). */
function LessonsTab({ list, intro }: { list: BasicLesson[]; intro: string }) {
  const progress = useBasics((s) => s.progress);
  const close = useTraining((s) => s.close);
  useEffect(() => {
    void useBasics.getState().load();
  }, []);
  const done = list.filter((l) => progress[l.id]?.done).length;
  const next = nextLesson(progress, list);
  const go = (id: string) => {
    close();
    useBasics.getState().start(id);
  };
  return (
    <>
      <p className="mb-2">{intro}</p>
      <p className="mb-2 text-xs text-stone-500 dark:text-stone-400">
        {done} de {list.length} lições concluídas
      </p>
      {next && (
        <button onClick={() => go(next)} className={`${primary} mb-3`}>
          {done ? 'Continuar' : 'Começar'}: {list.find((l) => l.id === next)!.title}
        </button>
      )}
      {chapters(list).map((c) => (
        <div key={c.chapter} className="mb-3">
          <p className="mb-1 font-semibold">{c.chapter}</p>
          <ul className="space-y-1">
            {c.lessons.map((l) => (
              <li key={l.id}>
                <button
                  onClick={() => go(l.id)}
                  className="flex w-full items-center justify-between rounded-lg border border-stone-200 px-3 py-2 text-left hover:bg-stone-50 dark:border-stone-700 dark:hover:bg-stone-700/50"
                >
                  <span>
                    {progress[l.id]?.done ? '✅ ' : ''}
                    {l.title}
                  </span>
                  <span className="text-xs text-stone-500 dark:text-stone-400">{progress[l.id]?.done ? 'Repetir' : `${l.steps.length} passos`}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

const TABS: { id: HubTab; label: string }[] = [
  { id: 'basico', label: '📚 Básico' },
  { id: 'armadilhas', label: '⚡ Armadilhas' },
  { id: 'erros', label: '🎯 Meus erros' },
  { id: 'puzzles', label: '🧩 Puzzles' },
  { id: 'finais', label: '♔ Finais' },
  { id: 'aberturas', label: '📖 Aberturas' },
];

function inTime(ms: number): string {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${Math.max(1, min)} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  return `${d} dia${d > 1 ? 's' : ''}`;
}

const primary = 'w-full rounded-lg bg-emerald-600 py-2.5 font-semibold text-white hover:bg-emerald-700';
const secondary = 'w-full rounded-lg bg-stone-200 py-2.5 font-semibold hover:bg-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600';

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-lg bg-stone-100 p-2 text-center dark:bg-stone-900">
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-stone-500 dark:text-stone-400">{label}</p>
    </div>
  );
}

/** Aba "Meus erros": exercícios das suas partidas + padrões. */
function MistakesTab() {
  const all = useExercise((s) => s.all);
  const start = useExercise((s) => s.start);
  const close = useTraining((s) => s.close);
  if (!all) return <p className="text-stone-500">Carregando…</p>;
  const errors = all.filter((e) => e.kind !== 'abertura');
  const now = Date.now();
  const due = sessionQueue(errors, now);
  const dueTotal = errors.filter((e) => e.due <= now).length;
  const next = errors.length && !dueTotal ? Math.min(...errors.map((e) => e.due)) : null;
  const go = (q: typeof errors) => {
    close();
    start(q);
  };
  return (
    <>
      <ReanalyzeCard />
      <PatternsCard />
      {errors.length === 0 ? (
        <p className="rounded-lg bg-stone-100 p-3 dark:bg-stone-900">
          Ainda não há exercícios. Eles são criados automaticamente quando a revisão de uma partida termina: jogue contra o computador, importe suas partidas ou abra as que já estão em 📂 Partidas. Nas partidas importadas, o seu lado é o de baixo do tabuleiro.
        </p>
      ) : (
        <>
          <div className="mb-3 grid grid-cols-3 gap-2">
            <Stat value={dueTotal} label="para agora" />
            <Stat value={errors.length} label="no total" />
            <Stat value={errors.filter((e) => e.box >= 3).length} label="aprendidos" />
          </div>
          {due.length > 0 ? (
            <button onClick={() => go(due)} className={primary}>
              Começar treino ({due.length} exercício{due.length > 1 ? 's' : ''})
            </button>
          ) : (
            <>
              <p className="mb-2">Nenhum exercício para agora{next ? `. O próximo volta em ${inTime(next - now)}` : ''}. 👏</p>
              <button onClick={() => go([...errors].sort((a, b) => a.due - b.due).slice(0, 10))} className={secondary}>
                Treinar mesmo assim
              </button>
            </>
          )}
        </>
      )}
    </>
  );
}

/** Aba "Puzzles": por tema, no seu nível, com foco sugerido pelos seus erros. */
function PuzzlesTab() {
  const rating = usePuzzles((s) => s.rating);
  const all = usePuzzles((s) => s.all);
  const start = usePuzzles((s) => s.start);
  const close = useTraining((s) => s.close);
  const [report, setReport] = useState<PatternReport | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    void usePuzzles.getState().load();
    listGames()
      .then((gs) => setReport(findPatterns(gs)))
      .catch(() => {});
  }, []);
  const go = async (themes: string[], label: string) => {
    const ok = await start(themes, label);
    if (ok) close();
    else setMsg('Não há puzzles novos para esse tema no seu nível.');
  };
  const top = report?.top;
  return (
    <>
      <p className="mb-2">
        Puzzles reais do Lichess (domínio público), escolhidos perto do seu nível. Seu rating de puzzle: <strong>{rating}</strong>
        {all ? ` · ${all.length} puzzles disponíveis` : ''}.
      </p>
      {top && (
        <button onClick={() => go(THEME_TO_PUZZLES[top.theme], THEME_LESSONS[top.theme].label)} className={`${primary} mb-3`}>
          🎯 Treinar o seu foco: {THEME_LESSONS[top.theme].label.toLowerCase()} (10 puzzles)
        </button>
      )}
      <p className="mb-1.5 font-semibold">Escolha um tema</p>
      <div className="mb-3 flex flex-wrap gap-1.5">
        <button onClick={() => go([], 'Misturado')} className="rounded-full bg-emerald-100 px-3 py-1.5 font-medium text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100">
          🎲 Misturado
        </button>
        {Object.entries(PUZZLE_THEMES_PT).map(([id, pt]) => (
          <button key={id} onClick={() => go([id], pt)} className="rounded-full bg-stone-200 px-3 py-1.5 hover:bg-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600">
            {pt}
          </button>
        ))}
      </div>
      {msg && <p className="text-orange-700 dark:text-orange-400">{msg}</p>}
    </>
  );
}

/** Aba "Finais": lições de técnica contra o computador. */
function EndgamesTab() {
  const progress = useEndgameNotes((s) => s.progress);
  const close = useTraining((s) => s.close);
  useEffect(() => {
    void loadEndgameProgress();
  }, []);
  return (
    <>
      <p className="mb-2">Finais que todo iniciante precisa saber. Você tem as brancas; o computador defende com força máxima e o tutor comenta a técnica.</p>
      <ul className="space-y-2">
        {LESSONS.map((l) => {
          const p = progress[l.id];
          return (
            <li key={l.id} className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 p-2.5 dark:border-stone-700">
              <span>
                <span className="font-semibold">
                  {p?.done ? '✅ ' : ''}
                  {l.title}
                </span>
                <span className="block text-xs text-stone-500 dark:text-stone-400">
                  até {l.maxMoves} lances{p?.best ? ` · seu recorde: ${p.best}` : ''}
                </span>
              </span>
              <button
                onClick={() => {
                  close();
                  startLesson(l.id);
                }}
                className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
              >
                {p?.done ? 'Repetir' : 'Começar'}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Aba "Aberturas": onde você sai da teoria e treino com repetição espaçada. */
function OpeningsTab() {
  const all = useExercise((s) => s.all);
  const start = useExercise((s) => s.start);
  const close = useTraining((s) => s.close);
  if (!all) return <p className="text-stone-500">Carregando…</p>;
  const drills = all.filter((e) => e.kind === 'abertura');
  const summary = summarizeOpeningDrills(drills);
  const now = Date.now();
  const due = sessionQueue(drills, now);
  const go = (q: typeof drills) => {
    close();
    start(q);
  };
  if (!drills.length)
    return (
      <p className="rounded-lg bg-stone-100 p-3 dark:bg-stone-900">
        Ainda não há treinos de abertura. Quando a revisão de uma partida mostra que foi <strong>você</strong> quem saiu da teoria, a posição vira um
        treino: você pratica a continuação da teoria até ela ficar natural.
      </p>
    );
  return (
    <>
      <p className="mb-2 font-semibold">Onde você costuma sair da teoria</p>
      <table className="mb-3 w-full">
        <thead>
          <tr className="text-left text-xs text-stone-500 dark:text-stone-400">
            <th className="font-medium">Abertura</th>
            <th className="font-medium">Partidas</th>
            <th className="font-medium">Sai no lance</th>
          </tr>
        </thead>
        <tbody>
          {summary.map((s) => (
            <tr key={s.opening} className="border-t border-stone-200 dark:border-stone-700">
              <td className="py-1.5">{s.opening}</td>
              <td className="tabular-nums">{s.drills}</td>
              <td className="tabular-nums">~{Math.round(s.avgMove)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {due.length > 0 ? (
        <button onClick={() => go(due)} className={primary}>
          Treinar aberturas ({due.length})
        </button>
      ) : (
        <button onClick={() => go([...drills].sort((a, b) => a.due - b.due).slice(0, 10))} className={secondary}>
          Treinar mesmo assim
        </button>
      )}
    </>
  );
}

/** Centro de treino "🎯 Treinar". */
export default function TrainingHub() {
  const { isOpen, tab, setTab, close } = useTraining();
  useEffect(() => {
    if (isOpen) void useExercise.getState().openHome();
  }, [isOpen]);
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="treinar-titulo"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-4 text-sm shadow-xl sm:rounded-2xl dark:bg-stone-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 id="treinar-titulo" className="text-lg font-bold">
            🎯 Treinar
          </h2>
          <button onClick={close} className="rounded-lg px-3 py-1 hover:bg-stone-100 dark:hover:bg-stone-700" aria-label="Fechar">
            ✕
          </button>
        </div>
        <DailyCard />
        <div role="tablist" className="mb-3 grid grid-cols-3 gap-1 rounded-lg bg-stone-100 p-1 dark:bg-stone-900">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-md px-0.5 py-1.5 text-[11px] leading-tight font-medium sm:text-sm ${tab === t.id ? 'bg-white shadow dark:bg-stone-700' : 'text-stone-600 dark:text-stone-300'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div role="tabpanel">
          {tab === 'basico' && (
            <LessonsTab
              list={BASIC_LESSONS}
              intro="Do zero: como as peças andam, as regras especiais, o xeque-mate e as primeiras táticas. Lições curtas, com exercícios no tabuleiro."
            />
          )}
          {tab === 'armadilhas' && (
            <LessonsTab
              list={TRAP_LESSONS}
              intro="Golpes rápidos de abertura: mates em poucos lances, jeitos de ganhar peças logo no começo e, principalmente, como não cair neles. Você joga e o adversário responde."
            />
          )}
          {tab === 'erros' && <MistakesTab />}
          {tab === 'puzzles' && <PuzzlesTab />}
          {tab === 'finais' && <EndgamesTab />}
          {tab === 'aberturas' && <OpeningsTab />}
        </div>
      </div>
    </div>
  );
}
