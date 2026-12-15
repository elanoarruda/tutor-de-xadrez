import { useOpening, useOpeningDb } from '../openings/useOpening';
import { openingInfoFor } from '../openings/openingInfo';
import type { OpeningMatch } from '../openings/lookup';
import { useGame } from '../store/gameStore';
import { moveLabel } from '../lib/game';
import { linePt } from '../lib/notation';

function SideCard({ m, role }: { m: OpeningMatch; role: 'Abertura' | 'Defesa' }) {
  return (
    <div className="rounded-lg bg-stone-100 p-2.5 dark:bg-stone-900">
      <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
        {role} · {role === 'Abertura' ? 'brancas' : 'pretas'}
      </p>
      <p className="font-semibold">
        <span className="mr-1.5 font-mono text-xs">{m.eco}</span>
        {m.pt}
      </p>
      <p className="text-xs text-stone-500 dark:text-stone-400">{m.en}</p>
    </div>
  );
}

export default function OpeningTab() {
  const { current, white, black, inBook, leftBookPly } = useOpening();
  const failed = useOpeningDb((s) => s.failed);
  const loaded = useOpeningDb((s) => !!s.db);
  const moves = useGame((s) => s.moves);
  const goTo = useGame((s) => s.goTo);

  if (failed) return <p className="p-4 text-sm text-red-600">Não foi possível carregar a base de aberturas.</p>;
  if (!loaded) return <p className="p-4 text-sm text-stone-500">Carregando a base de aberturas…</p>;
  if (!current)
    return (
      <p className="p-4 text-sm text-stone-500 dark:text-stone-400">
        Faça os primeiros lances para identificar a abertura. A busca é pela posição, então funciona mesmo quando a ordem dos lances muda
        (transposição).
      </p>
    );

  // Conteúdo didático: da linha atual, ou do outro lado se não houver
  const infos = [current, white, black]
    .filter((m): m is OpeningMatch => !!m)
    .map((m) => ({ m, found: openingInfoFor(m.en) }))
    .filter((x, i, arr) => x.found && arr.findIndex((y) => y.found?.key === x.found?.key) === i);
  const left = leftBookPly !== null ? moves[leftBookPly] : null;

  return (
    <div className="space-y-3 p-4">
      <div className="grid gap-2 sm:grid-cols-2">
        {white && <SideCard m={white} role="Abertura" />}
        {black && <SideCard m={black} role="Defesa" />}
      </div>

      <p className="text-sm">
        <span className="font-semibold">Linha de referência ({current.eco}): </span>
        <span className="font-mono">{linePt(current.pgn)}</span>
      </p>

      {left ? (
        <button
          onClick={() => goTo(leftBookPly! + 1)}
          className="w-full rounded-lg bg-amber-50 px-3 py-2 text-left text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100"
        >
          📖 Você saiu da teoria no lance {left.moveNumber} ({moveLabel({ ...left, san: linePt(left.san) })}). Daqui em diante, siga os
          princípios: desenvolva as peças, controle o centro e faça o roque.
        </button>
      ) : (
        inBook && <p className="text-sm text-emerald-700 dark:text-emerald-400">📖 Ainda na teoria.</p>
      )}

      {infos.map(({ m, found }) => (
        <section key={found!.key} className="rounded-lg border border-stone-200 p-3 text-sm dark:border-stone-700">
          <h3 className="mb-2 font-bold">Sobre: {m.familyPt}</h3>
          <h4 className="font-semibold">Ideias principais</h4>
          <ul className="mb-2 list-disc pl-5">
            {found!.info.ideas.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <h4 className="font-semibold">♔ Planos das brancas</h4>
              <ul className="list-disc pl-5">
                {found!.info.whitePlans.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-semibold">♚ Planos das pretas</h4>
              <ul className="list-disc pl-5">
                {found!.info.blackPlans.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          </div>
          {found!.info.traps.length > 0 && (
            <>
              <h4 className="mt-2 font-semibold">⚠ Armadilhas comuns</h4>
              <ul className="space-y-1.5">
                {found!.info.traps.map((t) => (
                  <li key={t.name}>
                    <p className="font-medium">{t.name}</p>
                    <p className="font-mono text-xs">{linePt(t.moves)}</p>
                    <p>{t.explanation}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      ))}
    </div>
  );
}
