import { useState } from 'react';
import { useGame } from '../store/gameStore';
import { useUi } from '../store/uiStore';

export default function PgnImportDialog() {
  const open = useUi((s) => s.pgnDialogOpen);
  const setOpen = useUi((s) => s.setPgnDialogOpen);
  const setTab = useUi((s) => s.setTab);
  const importPgn = useGame((s) => s.importPgn);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function submit() {
    const err = importPgn(text);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setText('');
    setTab('lances');
    setOpen(false);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pgn-titulo"
        className="w-full max-w-lg rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl dark:bg-stone-800"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="pgn-titulo" className="mb-1 text-lg font-bold">Importar PGN</h2>
        <p className="mb-3 text-sm text-stone-600 dark:text-stone-300">
          Cole aqui o PGN da partida (no Chess.com: Partida → Compartilhar → PGN → Copiar).
        </p>
        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={9}
          spellCheck={false}
          placeholder="1. e4 e5 2. Nf3 Nc6 ..."
          className="w-full rounded-lg border border-stone-300 bg-stone-50 p-2 font-mono text-sm dark:border-stone-600 dark:bg-stone-900"
        />
        {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}
        <div className="mt-3 flex justify-end gap-2">
          <button onClick={() => setOpen(false)} className="rounded-lg px-4 py-2 hover:bg-stone-100 dark:hover:bg-stone-700">
            Cancelar
          </button>
          <button onClick={submit} className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700">
            Importar
          </button>
        </div>
      </div>
    </div>
  );
}
