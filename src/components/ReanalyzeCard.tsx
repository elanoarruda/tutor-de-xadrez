import { useEffect } from 'react';
import { useReanalysis } from '../store/reanalysis';

/** Partidas analisadas com a régua antiga: ficam fora dos padrões até serem reanalisadas. */
export default function ReanalyzeCard() {
  const s = useReanalysis();
  useEffect(() => {
    void useReanalysis.getState().refresh();
  }, []);

  if (s.running) {
    const pct = s.total ? Math.round(((s.current - 1 + s.fraction) / s.total) * 100) : 0;
    return (
      <section className="mb-3 space-y-2 rounded-lg bg-sky-50 p-3 dark:bg-sky-950/40">
        <p className="font-semibold">
          {s.total ? `Reanalisando partida ${Math.max(1, s.current)} de ${s.total}…` : 'Preparando…'}
        </p>
        <div className="h-2 overflow-hidden rounded bg-white dark:bg-stone-900" role="progressbar" aria-label="Progresso da reanálise" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0, pct)}>
          <div className="h-full bg-emerald-600 transition-[width]" style={{ width: `${Math.max(0, pct)}%` }} />
        </div>
        <p className="text-xs">Você pode fechar esta janela e continuar usando o app. O que já terminou fica salvo.</p>
        <button onClick={s.cancel} className="rounded-lg bg-white px-3 py-1.5 font-medium shadow-sm dark:bg-stone-800">
          Parar
        </button>
      </section>
    );
  }
  if (!s.pending) return null;
  const one = s.pending === 1;
  return (
    <section className="mb-3 space-y-2 rounded-lg bg-sky-50 p-3 dark:bg-sky-950/40">
      <p>
        <strong>
          {s.pending} {one ? 'partida precisa' : 'partidas precisam'} ser {one ? 'reanalisada' : 'reanalisadas'}.
        </strong>{' '}
        {one ? 'Ela não tem' : 'Elas não têm'} análise com os limites atuais, por isso {one ? 'fica' : 'ficam'} fora da conta dos seus erros mais comuns.
      </p>
      {s.failed > 0 && <p className="text-xs text-red-700 dark:text-red-300">{s.failed === 1 ? '1 partida não pôde ser analisada.' : `${s.failed} partidas não puderam ser analisadas.`}</p>}
      <button onClick={() => void s.start()} className="rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-700">
        Reanalisar agora
      </button>
    </section>
  );
}
