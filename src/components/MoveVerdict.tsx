import { useGame } from '../store/gameStore';
import { useAnalysis } from '../store/analysisStore';
import { useReview } from '../coach/useReview';
import { CLASS_INFO, isMistake } from '../coach/classify';
import { explainMistake } from '../coach/explainMistake';
import { moveLabel } from '../lib/game';
import { sanPt } from '../lib/notation';
import ClassBadge from './ClassBadge';
import { moveScript } from '../speech/spokenText';
import { speak } from '../speech/speak';
import { useSpeech } from '../speech/speechStore';
import { useHideReply, useSuggestionsAllowed } from '../store/suggestions';
import { thePiece } from '../coach/pieces';
import { useUi } from '../store/uiStore';
import { useOpening } from '../openings/useOpening';
import { positionalFindings } from '../coach/positional';

/** Veredito sobre o lance que levou à posição exibida, com explicação nos erros. */
export default function MoveVerdict() {
  const cursor = useGame((s) => s.cursor);
  const moves = useGame((s) => s.moves);
  const prev = useGame((s) => s.prev);
  const setShowBest = useAnalysis((s) => s.setShowBest);
  const { reviews, materialLosses } = useReview();
  const allowSuggestions = useSuggestionsAllowed();
  const hideReply = useHideReply(cursor);
  const setTab = useUi((s) => s.setTab);
  const { leftBookPly, current: opening } = useOpening();

  if (cursor === 0) return null;
  const move = moves[cursor - 1];
  const r = reviews[cursor - 1];
  const label = moveLabel({ ...move, san: sanPt(move.san) });

  if (!r)
    return (
      <p className="rounded-lg bg-stone-100 px-3 py-2 text-sm text-stone-500 dark:bg-stone-900 dark:text-stone-400">
        Avaliando {label}…
      </p>
    );

  const info = CLASS_INFO[r.cls];
  const loss = materialLosses.find((ev) => ev.involvedPlies.includes(cursor - 1) || ev.capturePly === cursor - 1);
  const lossNote = loss && (
    <button
      onClick={() => setTab('revisao')}
      className="mt-2 block w-full rounded-md bg-red-50 px-2 py-1.5 text-left text-sm text-red-900 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-200"
    >
      ⚠ {loss.capturePly === cursor - 1 ? 'Aqui' : 'Este lance faz parte da sequência em que'} as {loss.side === 'w' ? 'brancas' : 'pretas'}{' '}
      {loss.capturePly === cursor - 1 ? 'perdem' : 'perderam'} {thePiece(loss.piece)} de {loss.square}. Ver explicação na Revisão →
    </button>
  );
  const serious = isMistake(r.cls);
  const e = serious ? explainMistake(r, moves, { hideReply }) : null;
  const notes = serious ? [] : positionalFindings(moves, cursor - 1).slice(0, 2);

  return (
    <div
      className={`rounded-lg border p-3 text-sm ${
        serious ? 'border-orange-300 bg-orange-50 dark:border-orange-800 dark:bg-orange-950/40' : 'border-stone-200 bg-stone-50 dark:border-stone-700 dark:bg-stone-900'
      }`}
    >
      <div className="flex items-center gap-2">
        <ClassBadge cls={r.cls} size="md" />
        <p className="font-semibold">
          {label} — {info.label}
        </p>
        <button
          onClick={() =>
            speak(moveScript(r, moves, { leftBook: leftBookPly === cursor - 1, opening: opening?.pt, hideReply }), {
              rate: useSpeech.getState().rate,
              voiceURI: useSpeech.getState().voiceURI,
            })
          }
          className="ml-auto shrink-0 rounded-md px-2 py-1 text-xs hover:bg-black/5 dark:hover:bg-white/10"
          title="Ouvir a explicação"
          aria-label="Ouvir a explicação deste lance"
        >
          🔈 Ouvir
        </button>
      </div>
      {lossNote}
      {leftBookPly === cursor - 1 && (
        <p className="mt-2 text-amber-800 dark:text-amber-300">
          📖 Com este lance a partida saiu da teoria{opening ? ` (${opening.pt})` : ''}.
        </p>
      )}
      {notes.length > 0 && (
        <ul className="mt-2 space-y-1">
          {notes.map((n) => (
            <li key={n.id} className={n.good ? 'text-emerald-800 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-300'}>
              {n.good ? '✓' : '⚠'} {n.what} {n.why} <span className="italic">Princípio: {n.principle}</span>
            </li>
          ))}
        </ul>
      )}
      {r.cls === 'livro' && opening && <p className="mt-1 text-stone-600 dark:text-stone-300">{opening.pt}</p>}
      {e && (
        <div className="mt-2 space-y-1.5">
          {e.threat && allowSuggestions && (
            <p>
              <span className="font-semibold">Ameaça agora: </span>
              {e.threat.san} <span className="text-xs text-red-700 dark:text-red-400">(seta vermelha)</span>
            </p>
          )}
          <p>{e.why}</p>
          {e.better && (
            <p>
              <span className="font-semibold">Melhor era: </span>
              {e.better.text}
              {e.alternatives.length > 0 && <> (ou {e.alternatives.join(', ')})</>}
            </p>
          )}
          <p className="text-stone-700 italic dark:text-stone-300">💡 Princípio: {e.principle}</p>
          <button
            onClick={() => {
              prev();
              setShowBest(true);
            }}
            className="mt-1 rounded-lg bg-white px-3 py-1.5 font-medium shadow-sm hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700"
          >
            ↶ Voltar e ver o melhor lance
          </button>
        </div>
      )}
    </div>
  );
}
