import { useMemo, useState } from 'react';
import { selectFen, selectLastMove, useGame } from '../store/gameStore';
import { buildChecklist } from '../coach/checklist';
import { useThreat } from '../coach/useThreat';

/** Checklist de pensamento: o jogador marca cada pergunta e pode abrir a ajuda do tutor. */
export default function Checklist({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const fen = useGame(selectFen);
  const last = useGame(selectLastMove);
  const [open, setOpen] = useState(defaultOpen);
  const [checked, setChecked] = useState<{ fen: string; ids: number[] }>({ fen, ids: [] });
  const [shown, setShown] = useState<{ fen: string; ids: number[] }>({ fen, ids: [] });
  const { threat, checked: threatChecked } = useThreat(fen);
  const items = useMemo(() => (open ? buildChecklist(fen, last, threat, threatChecked) : []), [open, fen, last, threat, threatChecked]);
  const ck = checked.fen === fen ? checked.ids : [];
  const sh = shown.fen === fen ? shown.ids : [];
  const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  return (
    <section className="rounded-lg border border-stone-200 dark:border-stone-700">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-3 py-2 font-semibold" aria-expanded={open}>
        <span>🧠 Checklist de pensamento {ck.length > 0 && <span className="text-xs font-normal">({ck.length}/5)</span>}</span>
        <span aria-hidden>{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <ol className="space-y-2 px-3 pb-3 text-sm">
          {items.map((it) => (
            <li key={it.id} className="rounded-md bg-stone-50 p-2 dark:bg-stone-900">
              <label className="flex cursor-pointer items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-emerald-600"
                  checked={ck.includes(it.id)}
                  onChange={() => setChecked((p) => ({ fen, ids: toggle(p.fen === fen ? p.ids : [], it.id) }))}
                />
                <span className={ck.includes(it.id) ? 'text-stone-500 line-through dark:text-stone-400' : ''}>
                  {it.id}. {it.question}
                </span>
              </label>
              <button
                onClick={() => setShown((p) => ({ fen, ids: toggle(p.fen === fen ? p.ids : [], it.id) }))}
                className="mt-1 ml-6 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              >
                {sh.includes(it.id) ? 'Esconder ajuda' : 'Ver ajuda do tutor'}
              </button>
              {sh.includes(it.id) && (
                <ul className="mt-1 ml-6 list-disc space-y-0.5 pl-4 text-stone-700 dark:text-stone-300">
                  {it.answer.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
