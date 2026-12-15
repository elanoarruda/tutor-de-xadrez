import { useEffect, useRef, useState } from 'react';
import { copyText, downloadText } from '../lib/clipboard';

interface Props {
  /** Gera o PGN na hora do clique (pode ser anotado). */
  getPgn: () => string | null;
  filename: string;
  /** Rótulo do botão de copiar (ex.: "Copiar PGN anotado"). */
  copyLabel?: string;
  compact?: boolean;
}

/**
 * Copiar / baixar PGN. Se o navegador bloquear a área de transferência,
 * mostra o PGN num campo já selecionado para copiar à mão.
 */
export default function PgnActions({ getPgn, filename, copyLabel = 'Copiar PGN', compact }: Props) {
  const [state, setState] = useState<'idle' | 'copiado' | 'manual' | 'erro'>('idle');
  const [manual, setManual] = useState('');
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (state === 'manual') ta.current?.select();
  }, [state]);

  async function copy() {
    const pgn = getPgn();
    if (!pgn) return setState('erro');
    if (await copyText(pgn)) {
      setState('copiado');
      setTimeout(() => setState('idle'), 2000);
    } else {
      setManual(pgn);
      setState('manual');
    }
  }
  function download() {
    const pgn = getPgn();
    if (!pgn) return setState('erro');
    downloadText(filename, pgn);
  }

  const btn = `${compact ? 'px-2.5 py-1 text-xs' : 'flex-1 py-2 text-sm'} rounded-lg bg-stone-200 font-medium hover:bg-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600`;
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <button onClick={copy} className={btn}>
          {state === 'copiado' ? '✓ Copiado!' : `📋 ${copyLabel}`}
        </button>
        <button onClick={download} className={btn}>
          ⬇ Baixar
        </button>
      </div>
      {state === 'manual' && (
        <div className="space-y-1">
          <p className="text-xs text-stone-600 dark:text-stone-300">
            O navegador não deixou copiar automaticamente. O PGN está selecionado abaixo: copie com <kbd>Ctrl+C</kbd> (no celular, toque e segure).
          </p>
          <textarea
            ref={ta}
            readOnly
            value={manual}
            rows={5}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-lg border border-stone-300 bg-stone-50 p-2 font-mono text-xs dark:border-stone-600 dark:bg-stone-900"
          />
          <button onClick={() => setState('idle')} className="text-xs underline">
            Fechar
          </button>
        </div>
      )}
      {state === 'erro' && <p className="text-xs text-red-600">Não foi possível gerar o PGN desta partida.</p>}
    </div>
  );
}
