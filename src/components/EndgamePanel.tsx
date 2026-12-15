import { useState } from 'react';
import { useGame } from '../store/gameStore';
import { LESSONS } from '../endgames/lessons';
import { startLesson, useEndgameNotes } from '../endgames/useEndgameCoach';
import { useTraining } from '../store/trainingHub';
import { restoreLastGame } from '../store/restore';

const GOAL: Record<string, string> = {
  mate: 'Dê xeque-mate',
  promover: 'Promova o peão',
  'parar-peao': 'Capture o peão antes que ele promova',
};

/** Painel da lição de final: técnica, objetivo, comentários do tutor e resultado. */
export default function EndgamePanel() {
  const id = useGame((s) => s.lesson);
  const moves = useGame((s) => s.moves);
  const result = useGame((s) => s.lessonResult);
  const notes = useEndgameNotes((s) => s.notes);
  const progress = useEndgameNotes((s) => s.progress);
  const [showTech, setShowTech] = useState(true);
  const lesson = LESSONS.find((l) => l.id === id);
  if (!lesson) return null;
  const used = moves.filter((m) => m.color === 'w').length;
  const btn = 'rounded-lg px-3 py-2 text-sm font-semibold active:scale-[0.98]';
  const best = progress[lesson.id]?.best;

  return (
    <section className="space-y-3 rounded-xl bg-white p-4 shadow dark:bg-stone-800" aria-live="polite">
      <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
        <span>♔ Treino de finais{best ? ` · seu recorde: ${best} lances` : ''}</span>
        <button onClick={() => restoreLastGame()} className="underline">
          Sair
        </button>
      </div>
      <h2 className="text-lg font-bold">{lesson.title}</h2>
      <p className="font-semibold">
        🎯 {GOAL[lesson.goal]} em até {lesson.maxMoves} lances · você jogou {used}
      </p>

      <div className="rounded-lg bg-stone-100 p-3 text-sm dark:bg-stone-900">
        <button onClick={() => setShowTech(!showTech)} className="flex w-full justify-between font-semibold" aria-expanded={showTech}>
          📘 A técnica <span aria-hidden>{showTech ? '▴' : '▾'}</span>
        </button>
        {showTech && (
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {lesson.technique.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
      </div>

      {notes[0] && !result && <p className="rounded-lg bg-sky-50 p-2.5 text-sm dark:bg-sky-950/40">🧑‍🏫 {notes[0]}</p>}

      {result && (
        <div
          className={`rounded-lg p-3 text-sm ${result.state === 'sucesso' ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'bg-orange-50 dark:bg-orange-950/40'}`}
        >
          <p className="font-semibold">{result.state === 'sucesso' ? `🎉 ${result.reason} Em ${used} lances.` : `✗ ${result.reason}`}</p>
          {result.state === 'falhou' && <p>Releia a técnica e tente de novo — use 💡 Dica se travar.</p>}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button onClick={() => startLesson(lesson.id)} className={`${btn} bg-stone-200 hover:bg-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600`}>
          ↺ Recomeçar
        </button>
        <button onClick={() => useTraining.getState().open('finais')} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}>
          Outras lições
        </button>
      </div>
    </section>
  );
}
