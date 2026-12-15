import { useState } from 'react';
import { useGame } from '../store/gameStore';
import { useUi } from '../store/uiStore';
import Modal from './Modal';
import OnlineImport from './OnlineImport';

/** Importar partidas: pelo nome de usuário ou colando o PGN. */
export default function PgnImportDialog() {
  const open = useUi((s) => s.pgnDialogOpen);
  const setOpen = useUi((s) => s.setPgnDialogOpen);
  const setTab = useUi((s) => s.setTab);
  const importPgn = useGame((s) => s.importPgn);
  const [how, setHow] = useState<'usuario' | 'pgn'>('usuario');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!open) return null;

  function finish() {
    setTab('lances');
    setOpen(false);
  }
  function submit() {
    const err = importPgn(text);
    setError(err);
    if (err) return;
    setText('');
    finish();
  }

  return (
    <Modal title="Importar partida" onClose={() => setOpen(false)}>
      <div role="tablist" className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-stone-100 p-1 dark:bg-stone-900">
        {(
          [
            ['usuario', 'Pelo usuário'],
            ['pgn', 'Colar PGN'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={how === id}
            onClick={() => setHow(id)}
            className={`rounded-md py-1.5 font-medium ${how === id ? 'bg-white shadow dark:bg-stone-700' : 'text-stone-600 dark:text-stone-300'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {how === 'usuario' ? (
        <OnlineImport onOpened={finish} />
      ) : (
        <>
          <p className="mb-3 text-stone-600 dark:text-stone-300">Cole aqui o PGN da partida (no Chess.com: Partida → Compartilhar → PGN → Copiar).</p>
          <textarea
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={9}
            spellCheck={false}
            placeholder="1. e4 e5 2. Nf3 Nc6 ..."
            className="w-full rounded-lg border border-stone-300 bg-stone-50 p-2 font-mono text-sm dark:border-stone-600 dark:bg-stone-900"
          />
          {error && (
            <p className="mt-2 text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          )}
          <button onClick={submit} className="mt-3 w-full rounded-lg bg-emerald-600 py-2.5 font-semibold text-white hover:bg-emerald-700">
            Importar
          </button>
        </>
      )}
    </Modal>
  );
}
