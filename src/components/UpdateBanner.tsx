import { useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

/** Avisa quando há versão nova e atualiza com um toque (a partida aberta é restaurada). */
export default function UpdateBanner() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const update = useRef<((reload?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    let check: (() => void) | null = null;
    update.current = registerSW({
      onNeedRefresh: () => setReady(true),
      onRegisteredSW: (_url, reg) => {
        if (!reg) return;
        let last = Date.now();
        // O app instalado pode ficar aberto por dias: procura versão nova ao voltar para ele
        check = () => {
          if (document.visibilityState !== 'visible' || Date.now() - last < 30 * 60_000) return;
          last = Date.now();
          reg.update().catch(() => {});
        };
        document.addEventListener('visibilitychange', check);
      },
    });
    return () => {
      if (check) document.removeEventListener('visibilitychange', check);
    };
  }, []);

  if (!ready) return null;
  return (
    <div className="mx-4 mb-3 flex items-center gap-2 rounded-lg bg-sky-100 py-2 pl-3 pr-2 text-sm dark:bg-sky-950/60" role="status">
      <p className="min-w-0 flex-1">✨ Há uma versão nova do app.</p>
      <button
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void update.current?.(true);
        }}
        className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {busy ? 'Atualizando…' : 'Atualizar'}
      </button>
    </div>
  );
}
