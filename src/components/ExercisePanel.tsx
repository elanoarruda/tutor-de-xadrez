import { DAILY_LABEL } from '../daily/daily';
import { useDaily } from '../daily/dailyStore';
import { useMemo } from 'react';
import { useExercise } from '../store/exerciseStore';
import { useGame } from '../store/gameStore';
import { buildHint } from '../coach/hints';
import { explainMistake } from '../coach/explainMistake';
import { CLASS_INFO } from '../coach/classify';
import ClassBadge from './ClassBadge';
import { useTraining } from '../store/trainingHub';

/** Painel do treino "Meus erros": enunciado, correção, solução e resumo da sessão. */
export default function ExercisePanel() {
  const s = useExercise();
  const moves = useGame((g) => g.moves);
  const ex = s.queue[s.index];
  // Treinos de abertura não guardam linhas do motor: a "solução" é a teoria
  const solution = useMemo(
    () =>
      ex
        ? ex.lines.length
          ? buildHint(ex.fen, ex.lines[0]).solution
          : { uci: ex.accepted[0], text: `Teoria: ${ex.bestText}.`, why: ex.mistakeWhy, principle: ex.principle, line: '' }
        : null,
    [ex],
  );
  const isOpening = ex?.kind === 'abertura';

  const btn = 'rounded-lg px-3 py-2 text-sm font-semibold active:scale-[0.98]';
  const primary = `${btn} bg-emerald-600 text-white hover:bg-emerald-700`;
  const secondary = `${btn} bg-stone-200 hover:bg-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600`;

  if (s.finished && s.label === DAILY_LABEL)
    return (
      <section className="space-y-3 rounded-xl bg-white p-4 shadow dark:bg-stone-800">
        <h2 className="text-lg font-bold">Primeira parte concluída! 💪</h2>
        <p>
          Você acertou <strong>{s.results.filter((r) => r === 'acertou').length}</strong> de {s.results.length} de primeira. Agora faltam os puzzles.
        </p>
        <button onClick={() => void useDaily.getState().startPuzzles()} className={primary}>
          Continuar para os puzzles →
        </button>
      </section>
    );
  if (s.finished) {
    const ok = s.results.filter((r) => r === 'acertou').length;
    const hint = s.results.filter((r) => r === 'com-dica').length;
    return (
      <section className="space-y-3 rounded-xl bg-white p-4 shadow dark:bg-stone-800">
        <h2 className="text-lg font-bold">Sessão concluída! 🎉</h2>
        <p>
          Você acertou <strong>{ok}</strong> de {s.results.length} de primeira{hint ? ` e mais ${hint} com dica` : ''}.
        </p>
        <p className="text-sm text-stone-600 dark:text-stone-300">
          Os exercícios que você errou voltam em alguns minutos; os que acertou, daqui a alguns dias. Repetir no tempo certo é o que fixa o
          aprendizado.
        </p>
        <div className="flex gap-2">
          <button onClick={() => useTraining.getState().open()} className={primary}>
            Treinar mais
          </button>
          <button onClick={() => useExercise.getState().exit()} className={secondary}>
            Sair do treino
          </button>
        </div>
      </section>
    );
  }
  if (!ex || !solution) return null;

  const side = ex.color === 'w' ? 'brancas' : 'pretas';
  const lossLabel = s.grade?.loss != null ? `${Math.round(s.grade.loss)}%` : '';
  const triedReview = s.grade?.review;

  return (
    <section className="space-y-3 rounded-xl bg-white p-4 shadow dark:bg-stone-800" aria-live="polite">
      <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
        <span>
          Exercício {s.index + 1} de {s.queue.length}
        </span>
        <button onClick={() => useExercise.getState().exit()} className="underline">
          Sair do treino
        </button>
      </div>

      {isOpening ? (
        <div>
          <h2 className="text-lg font-bold">📖 Continue a teoria: {ex.opening}</h2>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
            Lances até aqui: <span className="font-mono">{ex.line}</span>. Na partida ({ex.context}) você jogou <strong>{ex.playedLabel}</strong> e saiu da
            teoria. Qual é o lance das {side} pela teoria?
          </p>
        </div>
      ) : (
      <div>
        <h2 className="text-lg font-bold">🎯 Encontre o melhor lance para as {side}</h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
          {ex.context}. Nesta posição você jogou{' '}
          <span className="inline-flex items-center gap-1 font-semibold">
            {ex.playedLabel} <ClassBadge cls={ex.cls} />
          </span>{' '}
          ({CLASS_INFO[ex.cls].label.toLowerCase()}).
        </p>
      </div>
      )}

      {s.status === 'pensando' && !s.showSolution && (
        <>
          <p className="text-sm">
            {isOpening
              ? 'Lembre dos princípios: desenvolver cavalos e bispos, disputar o centro e preparar o roque. Use 💡 Dica se travar.'
              : 'Pense: o que o adversário ameaça? Quais são seus xeques, capturas e ameaças? Use 💡 Dica se travar.'}
          </p>
          <button onClick={() => useExercise.getState().revealSolution()} className={secondary}>
            Ver solução
          </button>
        </>
      )}

      {s.status === 'avaliando' && <p className="text-sm">⏳ Avaliando o seu lance…</p>}

      {s.status === 'certo' && (
        <div className="space-y-1.5 rounded-lg bg-emerald-50 p-3 text-sm dark:bg-emerald-950/40">
          {isOpening && (
            <p className="font-semibold">
              {s.grade?.offBook
                ? `👍 Bom lance, mas fora da teoria (perde só ${lossLabel}). A teoria segue com ${ex.bestText}. Este treino volta amanhã.`
                : '🎉 Certo! É a teoria.'}
            </p>
          )}
          {!isOpening && (
          <p className="font-semibold">
            🎉 Certo!{' '}
            {s.grade?.exact
              ? moves[0]?.uci === ex.lines[0].pv[0]
                ? 'É exatamente o melhor lance.'
                : 'Esse lance é tão bom quanto o melhor.'
              : `Seu lance também é bom${s.grade?.loss ? ` (perde só ${lossLabel})` : ''}.`}
          </p>
          )}
          {!isOpening && moves[0]?.uci !== ex.lines[0]?.pv[0] && <p>O lance do motor era {solution.text.replace('Melhor lance: ', '').replace(/\.$/, '')}.</p>}
          <p>
            <strong>Por que o melhor lance funciona:</strong> {solution.why}
          </p>
          <p>
            <strong>O que deu errado na partida ({ex.playedLabel}):</strong> {ex.mistakeWhy}
          </p>
          <p className="italic">💡 {ex.principle}</p>
          {s.firstResult === 'com-dica' && <p className="text-xs">Você usou dica: este exercício volta amanhã.</p>}
          {s.firstResult === 'errou' && <p className="text-xs">Como a primeira tentativa não valeu, ele volta em alguns minutos.</p>}
        </div>
      )}

      {s.status === 'errado' && (
        <div className="space-y-1.5 rounded-lg bg-orange-50 p-3 text-sm dark:bg-orange-950/40">
          <p className="font-semibold">
            {s.grade?.sameMistake ? '↺ Esse é o mesmo lance da partida.' : `✗ Ainda não. Esse lance perde ${lossLabel} de chance de vitória.`}
          </p>
          <p>{s.grade?.sameMistake ? ex.mistakeWhy : triedReview ? explainMistake(triedReview).why : ''}</p>
          <p className="text-xs">A seta vermelha mostra a resposta do adversário.</p>
        </div>
      )}

      {s.showSolution && s.status === 'pensando' && (
        <div className="space-y-1.5 rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-900/30">
          <p className="font-semibold">✅ {solution.text}</p>
          <p>
            <strong>Por quê:</strong> {solution.why}
          </p>
          <p>
            <strong>O que deu errado na partida ({ex.playedLabel}):</strong> {ex.mistakeWhy}
          </p>
          <p className="italic">💡 {ex.principle}</p>
          <p className="text-xs">Jogue o lance no tabuleiro para fixar, ou passe para o próximo. Este exercício volta em alguns minutos.</p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {s.status === 'errado' && (
          <>
            <button onClick={() => useExercise.getState().retry()} className={secondary}>
              ↶ Tentar de novo
            </button>
            <button onClick={() => useExercise.getState().revealSolution()} className={secondary}>
              Ver solução
            </button>
          </>
        )}
        {(s.status === 'certo' || s.status === 'errado' || s.showSolution) && (
          <button onClick={() => useExercise.getState().next()} className={primary}>
            {s.index + 1 < s.queue.length ? 'Próximo →' : 'Ver resultado'}
          </button>
        )}
      </div>
    </section>
  );
}
