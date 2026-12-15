import { STEPS, useInstall } from '../install/installStore';

/** Convite para instalar, abaixo do menu. Some quando instalado ou dispensado. */
export function InstallBanner() {
  const { installed, dismissed, install, dismiss } = useInstall();
  if (installed || dismissed) return null;
  return (
    <div className="mx-4 mb-3 flex items-center gap-2 rounded-lg bg-emerald-50 py-2 pl-3 pr-1 text-sm dark:bg-emerald-950/40">
      <p className="min-w-0 flex-1">📲 Instale o app e use também sem internet.</p>
      <button onClick={() => void install()} className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700">
        Instalar app
      </button>
      <button onClick={dismiss} className="shrink-0 rounded-lg px-3 py-1.5 hover:bg-emerald-100 dark:hover:bg-emerald-900/40" aria-label="Dispensar convite para instalar">
        ✕
      </button>
    </div>
  );
}

/** Passo a passo para instalar pelo menu do navegador. */
export function InstallSteps() {
  const { stepsOpen, platform, closeSteps } = useInstall();
  if (!stepsOpen) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 sm:items-center" onClick={closeSteps}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="instalar-titulo"
        className="w-full max-w-md rounded-t-2xl bg-white p-4 text-sm shadow-xl sm:rounded-2xl dark:bg-stone-800"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="instalar-titulo" className="mb-2 text-lg font-bold">
          {platform === 'ios' ? 'Instalar no iPhone ou iPad' : platform === 'android' ? 'Instalar no Android' : 'Instalar no computador'}
        </h2>
        <ol className="list-decimal space-y-2 pl-5">
          {STEPS[platform].map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        {platform === 'ios' && (
          <p className="mt-3 rounded-lg bg-amber-50 p-2 dark:bg-amber-900/30">
            O app instalado pode começar sem as partidas que você jogou no Safari. Instale antes de começar a jogar.
          </p>
        )}
        <button onClick={closeSteps} className="mt-4 w-full rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-700">
          Entendi
        </button>
      </div>
    </div>
  );
}
