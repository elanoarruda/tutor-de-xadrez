import { DAILY_LABEL, streak } from '../daily/daily';
import { useDaily } from '../daily/dailyStore';
import { useMemo } from 'react';
import { Chess } from 'chess.js';
import { usePuzzles } from '../store/puzzleStore';
import { useGame } from '../store/gameStore';
import { PUZZLE_THEMES_PT, puzzleStart } from '../puzzles/puzzle';
import { buildHint } from '../coach/hints';

/** Painel do treino de puzzles: enunciado, correção, explicação do lance-chave e resumo. */
export default function PuzzlePanel() {
  const s = usePuzzles();
  const moves = useGame((g) => g.moves);
  const p = s.queue[s.index];
  const start = useMemo(() => (p ? puzzleStart(p) : null), [p]);
  // Explicação do primeiro lance do jogador (o lance-chave)
  const why = useMemo(() => {
    if (!p || !start) return null;
    try {
      // Se a solução termina em mate, a explicação fala do mate (e não de material)
      const c = new Chess(start.fen);
      for (const u of start.solution) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      const mateIn = c.isCheckmate() ? Math.ceil(start.solution.length / 2) : 0;
      const sign = start.color === 'w' ? 1 : -1;
      const score = mateIn ? ({ type: 'mate', value: sign * mateIn } as const) : ({ type: 'cp', value: sign * 400 } as const);
      return buildHint(start.fen, { multipv: 1, depth: 18, score, pv: start.solution }).solution;
    } catch {
      return null;
    }
  }, [p, start]);

  const btn = 'rounded-lg px-3 py-2 text-sm font-semibold active:scale-[0.98]';
  const primary = `${btn} bg-emerald-600 text-white hover:bg-emerald-700`;
  const secondary = `${btn} bg-stone-200 hover:bg-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600`;

  if (s.finished) {
    const ok = s.results.filter((r) => r.first === 'ok').length;
    const delta = s.rating - s.ratingAtStart;
    const daily = s.label === DAILY_LABEL;
    const n = streak(useDaily.getState().pref?.days ?? []);
    return (
      <section className="space-y-3 rounded-xl bg-white p-4 shadow dark:bg-stone-800">
        <h2 className="text-lg font-bold">{daily ? 'Treino do dia concluído! 🎉' : 'Sessão de puzzles concluída! 🧩'}</h2>
        {daily && (
          <p className="font-semibold">
            🔥 {n} {n === 1 ? 'dia seguido' : 'dias seguidos'}. Volte amanhã para continuar a sequência.
          </p>
        )}
        <p>
          Você resolveu <strong>{ok}</strong> de {s.results.length} de primeira.
        </p>
        <p>
          Seu rating de puzzle: <strong>{s.rating}</strong>{' '}
          <span className={delta >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}>
            ({delta >= 0 ? '+' : ''}
            {delta})
          </span>
        </p>
        <div className="flex gap-2">
          <button onClick={() => usePuzzles.getState().start(s.queue.flatMap((q) => q.themes).filter((t, i, a) => a.indexOf(t) === i), daily ? 'Misturado' : s.label)} className={primary}>
            Mais 10 puzzles
          </button>
          <button onClick={() => usePuzzles.getState().exit()} className={secondary}>
            Sair
          </button>
        </div>
      </section>
    );
  }
  if (!p || !start) return null;
  const side = start.color === 'w' ? 'brancas' : 'pretas';
  const themes = p.themes.map((t) => PUZZLE_THEMES_PT[t]).filter(Boolean);

  return (
    <section className="space-y-3 rounded-xl bg-white p-4 shadow dark:bg-stone-800" aria-live="polite">
      <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
        <span>
          🧩 Puzzle {s.index + 1} de {s.queue.length} · {s.label} · seu rating {s.rating}
        </span>
        <button onClick={() => usePuzzles.getState().exit()} className="underline">
          Sair
        </button>
      </div>
      <h2 className="text-lg font-bold">Encontre o melhor lance para as {side}</h2>
      <p className="text-sm text-stone-600 dark:text-stone-300">
        Puzzle de rating {p.rating}. {moves.length === 0 ? 'Veja o lance do adversário…' : 'O adversário acabou de jogar.'}
      </p>

      {s.status === 'pensando' && moves.length > 1 && <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">✓ Certo! Continue…</p>}

      {s.status === 'resolvido' && (
        <div className="space-y-1.5 rounded-lg bg-emerald-50 p-3 text-sm dark:bg-emerald-950/40">
          <p className="font-semibold">🎉 Resolvido!{s.first === 'dica' ? ' (com dica: não conta para o rating)' : ''}</p>
          {why && (
            <>
              <p>
                <strong>Por que funciona:</strong> {why.why}
              </p>
              <p className="italic">💡 {why.principle}</p>
            </>
          )}
          <p className="text-xs">Temas: {themes.join(', ')}</p>
        </div>
      )}

      {s.status === 'errado' && (
        <div className="rounded-lg bg-orange-50 p-3 text-sm dark:bg-orange-950/40">
          <p className="font-semibold">✗ Não é esse lance.</p>
          <p>Pense de novo: xeques, capturas e ameaças. O tema deste puzzle é {themes[0]?.toLowerCase() ?? 'tático'}.</p>
        </div>
      )}

      {s.status === 'solucao' && (
        <div className="space-y-1.5 rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-900/30">
          <p className="font-semibold">✅ {why?.text ?? 'Solução'}</p>
          {why && <p>{why.why}</p>}
          <p className="text-xs">Este puzzle não contou como resolvido.</p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {s.status === 'errado' && (
          <button onClick={() => usePuzzles.getState().retry()} className={secondary}>
            ↶ Tentar de novo
          </button>
        )}
        {(s.status === 'pensando' || s.status === 'errado') && moves.length > 0 && (
          <button onClick={() => usePuzzles.getState().showSolution()} className={secondary}>
            Ver solução
          </button>
        )}
        {(s.status === 'resolvido' || s.status === 'errado' || s.status === 'solucao') && (
          <button onClick={() => usePuzzles.getState().next()} className={primary}>
            {s.index + 1 < s.queue.length ? 'Próximo →' : 'Ver resultado'}
          </button>
        )}
        <a href={`https://lichess.org/training/${p.id}`} target="_blank" rel="noreferrer" className="self-center text-xs text-stone-500 underline dark:text-stone-400">
          Ver no Lichess
        </a>
      </div>
    </section>
  );
}
