import { useEffect, useState } from 'react';
import { useGame } from '../store/gameStore';
import { useReview } from '../coach/useReview';
import { useOpening } from '../openings/useOpening';
import { useAnalysis } from '../store/analysisStore';
import { useSpeech, type NarrationItem } from '../speech/speechStore';
import { introScript, keyMoments, moveScript } from '../speech/spokenText';
import { onVoicesChanged, portugueseVoices, speechAvailable } from '../speech/speak';
import { hideReplyFor } from '../store/suggestions';

/** Revisão falada: narra os momentos principais (ou todos os lances) sincronizando o tabuleiro. */
export default function SpeechControls() {
  const moves = useGame((s) => s.moves);
  const { reviews, accuracy } = useReview();
  const { leftBookPly, current } = useOpening();
  const progress = useAnalysis((s) => s.review);
  const mode = useGame((s) => s.mode);
  const showBest = useAnalysis((s) => s.showBest);
  const sp = useSpeech();
  const [voices, setVoices] = useState(() => portugueseVoices());
  useEffect(() => onVoicesChanged(() => setVoices(portugueseVoices())), []);

  const reviewing = progress.total > 0 && progress.done < progress.total;
  const can = moves.length > 0 && reviews.some(Boolean) && !reviewing;

  function build(narrationMode: 'principais' | 'todos'): NarrationItem[] {
    const opening = current?.pt;
    const plies = narrationMode === 'principais' ? keyMoments(reviews, leftBookPly) : moves.map((_, i) => i);
    const items: NarrationItem[] = [{ cursor: null, text: introScript({ opening, accuracy, moments: plies.length, mode: narrationMode }) }];
    for (const i of plies) {
      const r = reviews[i];
      if (!r) continue;
      items.push({
        cursor: i + 1,
        text: moveScript(r, moves, {
          detail: narrationMode === 'todos' ? 'curto' : 'completo',
          leftBook: leftBookPly === i,
          opening,
          hideReply: hideReplyFor(mode, showBest, i + 1, moves.length),
        }),
      });
    }
    items.push({ cursor: null, text: 'Fim da revisão.' });
    return items;
  }

  const btn = 'rounded-lg px-3 py-1.5 text-sm font-semibold active:scale-[0.98] disabled:opacity-50';
  const item = sp.items[sp.pos];

  return (
    <section className="space-y-2 rounded-lg border border-stone-200 p-3 text-sm dark:border-stone-700" aria-label="Revisão falada">
      <h3 className="font-semibold">🔊 Revisão falada</h3>
      {!sp.narrating ? (
        <div className="flex flex-wrap gap-2">
          <button disabled={!can} onClick={() => sp.start(build('principais'), 'principais')} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}>
            ▶ Momentos principais
          </button>
          <button disabled={!can} onClick={() => sp.start(build('todos'), 'todos')} className={`${btn} bg-stone-200 hover:bg-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600`}>
            ▶ Lance a lance
          </button>
          {reviewing && <span className="self-center text-xs text-stone-500">aguarde a análise terminar…</span>}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => sp.skip(-1)} className={`${btn} bg-stone-200 dark:bg-stone-700`} aria-label="Anterior">
              ⏮
            </button>
            {sp.paused ? (
              <button onClick={sp.resume} className={`${btn} bg-emerald-600 text-white`}>
                ▶ Continuar
              </button>
            ) : (
              <button onClick={sp.pause} className={`${btn} bg-emerald-600 text-white`}>
                ⏸ Pausar
              </button>
            )}
            <button onClick={() => sp.skip(1)} className={`${btn} bg-stone-200 dark:bg-stone-700`} aria-label="Próximo">
              ⏭
            </button>
            <button onClick={sp.stop} className={`${btn} bg-stone-200 dark:bg-stone-700`}>
              ⏹ Parar
            </button>
            <span className="text-xs text-stone-500 dark:text-stone-400">
              {sp.pos + 1} de {sp.items.length}
            </span>
          </div>
          {item && <p className="rounded-md bg-stone-100 p-2 dark:bg-stone-900">🗣 {item.text}</p>}
        </>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
        <label className="flex items-center gap-1">
          Velocidade
          <select value={sp.rate} onChange={(e) => sp.setRate(Number(e.target.value))} className="rounded border border-stone-300 bg-white px-1 py-0.5 dark:border-stone-600 dark:bg-stone-800">
            {[0.8, 1, 1.2, 1.5].map((r) => (
              <option key={r} value={r}>
                {String(r).replace('.', ',')}×
              </option>
            ))}
          </select>
        </label>
        {voices.length > 1 && (
          <label className="flex items-center gap-1">
            Voz
            <select value={sp.voiceURI} onChange={(e) => sp.setVoice(e.target.value)} className="max-w-[11rem] rounded border border-stone-300 bg-white px-1 py-0.5 dark:border-stone-600 dark:bg-stone-800">
              <option value="">Automática</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={sp.autoSpeak} onChange={(e) => sp.setAutoSpeak(e.target.checked)} className="accent-emerald-600" />
          🔈 Falar ao navegar pelos lances
        </label>
      </div>
      {(!speechAvailable() || voices.length === 0) && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          Este navegador não tem voz em português instalada: a revisão mostra o texto e avança sozinha. No Windows, adicione uma voz em Configurações →
          Hora e idioma → Fala.
        </p>
      )}
    </section>
  );
}
