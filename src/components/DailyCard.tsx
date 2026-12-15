import { useEffect, useState } from 'react';
import { useDaily } from '../daily/dailyStore';
import { dayKey, streak } from '../daily/daily';
import { useTraining } from '../store/trainingHub';

const days = (n: number) => `${n} ${n === 1 ? 'dia seguido' : 'dias seguidos'}`;

/** Convite para o treino do dia, com a sequência de dias. */
export default function DailyCard() {
  const pref = useDaily((s) => s.pref);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void useDaily.getState().load();
  }, []);
  if (!pref) return null;
  const done = pref.days.includes(dayKey());
  const n = streak(pref.days);
  return (
    <section className="mb-3 flex items-center gap-3 rounded-lg bg-emerald-50 p-3 dark:bg-emerald-950/40">
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold">{done ? '✅ Treino do dia concluído' : '☀️ Treino do dia'}</h3>
        <p>
          {done
            ? `🔥 ${days(n)}. Volte amanhã!`
            : `Seus erros e 5 puzzles, em uns 5 minutos.${n ? ` 🔥 ${days(n)}: não perca a sequência.` : ''}`}
        </p>
      </div>
      {!done && (
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const ok = await useDaily.getState().start().catch(() => false);
            setBusy(false);
            if (ok) useTraining.getState().close();
          }}
          className="shrink-0 rounded-lg bg-emerald-600 px-4 py-2.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {pref.errorsDone === dayKey() ? 'Continuar' : 'Começar'}
        </button>
      )}
    </section>
  );
}
