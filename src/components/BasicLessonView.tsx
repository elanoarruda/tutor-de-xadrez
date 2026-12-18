import { useEffect, useMemo, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import type { Square } from 'chess.js';
import { BASIC_LESSONS, type Step } from '../basics/lessons';
import { useBasics } from '../basics/basicsStore';
import { accepted, enemySquares, keepTurn, lessonChess, minMoves, tryMove } from '../basics/play';
import { useSettings } from '../store/settings';
import { playCue, vibrate, type Cue } from '../lib/sound';

type Status = 'jogando' | 'certo' | 'errado';

const LAST = { background: 'rgba(250, 204, 21, 0.45)' };
const MARK = { background: 'rgba(16, 185, 129, 0.45)' };
const SELECTED = { background: 'rgba(59, 130, 246, 0.45)' };
const DOT = { background: 'radial-gradient(circle, rgba(15,23,42,0.35) 22%, transparent 24%)' };
const RING = { background: 'radial-gradient(circle, transparent 58%, rgba(15,23,42,0.35) 60%)' };

function feedback(cue: Cue) {
  const { sound, vibration, soundStyle } = useSettings.getState();
  if (sound) playCue(cue, soundStyle);
  if (vibration) vibrate(cue);
}

/** Posição de cada casa sobre o tabuleiro (brancas embaixo). */
const place = (sq: string) => ({
  left: `${(sq.charCodeAt(0) - 97) * 12.5}%`,
  top: `${(8 - Number(sq[1])) * 12.5}%`,
  width: '12.5%',
  height: '12.5%',
});

/** Um passo da lição: explicação ou tarefa no tabuleiro. */
function StepBoard({ step, onDone }: { step: Step; onDone: () => void }) {
  const [fen, setFen] = useState(step.fen);
  const [left, setLeft] = useState<string[]>(() => (step.kind === 'estrelas' ? step.stars : step.kind === 'capturar' ? enemySquares(step.fen) : []));
  const [count, setCount] = useState(0);
  const [status, setStatus] = useState<Status>('jogando');
  const [msg, setMsg] = useState('');
  const [errors, setErrors] = useState(0);
  const [last, setLast] = useState<[string, string] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const best = useMemo(
    () => (step.kind === 'estrelas' ? minMoves(step.fen, step.stars) : step.kind === 'capturar' ? minMoves(step.fen, enemySquares(step.fen)) : null),
    [step],
  );
  const color = step.fen.split(' ')[1];
  const task = step.kind !== 'texto';
  const playing = task && status === 'jogando';

  const shown = step.kind === 'texto' ? step.show : selected;
  const targets = useMemo(() => {
    if (!shown) return [];
    return lessonChess(fen).moves({ square: shown as Square, verbose: true });
  }, [fen, shown]);

  const styles = useMemo(() => {
    const st: Record<string, React.CSSProperties> = {};
    if (last) st[last[0]] = st[last[1]] = LAST;
    if (step.kind === 'texto') for (const m of step.marks ?? []) st[m] = MARK;
    if (selected) st[selected] = SELECTED;
    for (const m of targets) st[m.to] = { ...(st[m.to] ?? {}), ...(m.captured ? RING : DOT) };
    return st;
  }, [last, step, selected, targets]);

  function move(from: string, to: string): boolean {
    setSelected(null);
    if (!playing) return false;
    const r = tryMove(fen, from, to);
    if (!r) return false;
    const { chess, move } = r;
    setLast([from, to]);
    if (step.kind === 'estrelas' || step.kind === 'capturar') {
      const rest = left.filter((s) => s !== to);
      const n = count + 1;
      setCount(n);
      setLeft(rest);
      setFen(keepTurn(chess.fen(), color));
      feedback(move.captured || rest.length < left.length ? 'captura' : 'lance');
      if (!rest.length) {
        setStatus('certo');
        setMsg(best && n <= best ? `Perfeito! ${n} ${n === 1 ? 'lance' : 'lances'}, o mínimo possível. ⭐` : `Conseguiu em ${n} lances! Dá para fazer em ${best}: tente de novo se quiser.`);
      }
      return true;
    }
    if (step.kind !== 'lance') return false;
    setFen(chess.fen());
    if (accepted(step.accept, move, chess)) {
      feedback(chess.isCheckmate() ? 'mate' : move.captured ? 'captura' : chess.inCheck() ? 'xeque' : move.promotion ? 'promocao' : 'lance');
      setStatus('certo');
      setMsg(step.ok);
      return true;
    }
    feedback('lance');
    setStatus('errado');
    setErrors((e) => e + 1);
    const uci = from + to;
    setMsg(
      step.wrong?.[uci] ??
        (chess.isStalemate() ? 'Afogamento! O rei preto não está em xeque e não tem lances: seria empate. Tente de novo.' : 'Não é esse. Tente de novo.'),
    );
    return true;
  }

  function retry() {
    setFen(step.fen);
    setLast(null);
    setStatus('jogando');
    setMsg('');
    if (step.kind === 'estrelas') setLeft(step.stars);
    if (step.kind === 'capturar') setLeft(enemySquares(step.fen));
    setCount(0);
  }

  function onSquareClick(sq: Square) {
    if (!playing) return;
    if (selected && targets.some((m) => m.to === sq)) {
      move(selected, sq);
      return;
    }
    const p = lessonChess(fen).get(sq);
    setSelected(p && p.color === color && sq !== selected ? sq : null);
  }

  const hintArrow: [Square, Square, string][] =
    step.kind === 'lance' && status === 'errado' && errors >= 2 && Array.isArray(step.accept)
      ? [[step.accept[0].slice(0, 2) as Square, step.accept[0].slice(2, 4) as Square, 'rgba(22,163,74,0.85)']]
      : [];
  const arrows: [Square, Square, string?][] =
    step.kind === 'texto' ? (step.arrows ?? []).map(([a, b]) => [a as Square, b as Square, 'rgba(234,88,12,0.85)']) : hintArrow;

  const btn = 'rounded-lg px-4 py-2.5 font-semibold active:scale-[0.98]';
  return (
    <>
      <div className="relative aspect-square w-full touch-none select-none [container-type:inline-size]">
        <Chessboard
          id="tabuleiro-licao"
          position={fen}
          onPieceDrop={(a, b) => move(a, b)}
          onSquareClick={onSquareClick}
          onPieceDragBegin={() => setSelected(null)}
          arePiecesDraggable={playing}
          isDraggablePiece={({ piece }) => piece[0] === color}
          customSquareStyles={styles}
          customArrows={arrows}
          customDarkSquareStyle={{ backgroundColor: '#b58863' }}
          customLightSquareStyle={{ backgroundColor: '#f0d9b5' }}
          customBoardStyle={{ borderRadius: '6px', boxShadow: '0 4px 14px rgba(0,0,0,0.25)' }}
          animationDuration={180}
          autoPromoteToQueen
        />
        {step.kind === 'estrelas' &&
          left.map((s) => (
            <span key={s} aria-hidden="true" className="lesson-star pointer-events-none absolute z-10 flex items-center justify-center" style={place(s)}>
              ⭐
            </span>
          ))}
      </div>

      <section className="mt-3 space-y-3 rounded-xl bg-white p-4 shadow dark:bg-stone-800" aria-live="polite">
        {step.kind === 'texto' ? (
          step.text.map((t, i) => <p key={i}>{t}</p>)
        ) : (
          <p className="font-semibold">{step.text}</p>
        )}
        {(step.kind === 'estrelas' || step.kind === 'capturar') && status === 'jogando' && (
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {step.kind === 'estrelas' ? `Faltam ${left.length} ${left.length === 1 ? 'estrela' : 'estrelas'}` : `Faltam ${left.length} ${left.length === 1 ? 'peça' : 'peças'}`} ·{' '}
            {count} {count === 1 ? 'lance' : 'lances'}
          </p>
        )}
        {status === 'certo' && <p className="rounded-lg bg-emerald-50 p-3 font-medium text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100">✅ {msg}</p>}
        {status === 'errado' && (
          <div className="rounded-lg bg-orange-50 p-3 dark:bg-orange-950/40">
            <p className="font-medium">✗ {msg}</p>
            {step.kind === 'lance' && <p className="mt-1 text-sm">💡 {errors >= 2 && Array.isArray(step.accept) ? 'Siga a seta verde.' : step.hint}</p>}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {status === 'errado' && (
            <button onClick={retry} className={`${btn} bg-stone-200 hover:bg-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600`}>
              ↶ Tentar de novo
            </button>
          )}
          {status === 'certo' && (step.kind === 'estrelas' || step.kind === 'capturar') && best !== null && count > best && (
            <button onClick={retry} className={`${btn} bg-stone-200 hover:bg-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600`}>
              ↶ Repetir
            </button>
          )}
          {(!task || status === 'certo') && (
            <button onClick={onDone} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`} autoFocus>
              Continuar →
            </button>
          )}
        </div>
      </section>
    </>
  );
}

/** Tela de uma lição do básico, por cima do app. */
export default function BasicLessonView() {
  const open = useBasics((s) => s.open);
  const [index, setIndex] = useState(0);
  const lessonIndex = BASIC_LESSONS.findIndex((l) => l.id === open);
  const lesson = BASIC_LESSONS[lessonIndex];
  useEffect(() => setIndex(0), [open]);
  if (!lesson) return null;
  const finished = index >= lesson.steps.length;
  const next = BASIC_LESSONS[lessonIndex + 1];
  const { close, complete, start } = useBasics.getState();

  return (
    <div role="dialog" aria-modal="true" aria-label={`Lição: ${lesson.title}`} className="fixed inset-0 z-50 overflow-y-auto bg-stone-100 dark:bg-stone-900">
      <div className="mx-auto max-w-lg p-3 pb-8">
        <div className="mb-2 flex items-center gap-2">
          <button onClick={close} className="rounded-lg px-2 py-1 text-sm font-medium hover:bg-stone-200 dark:hover:bg-stone-800" aria-label="Fechar a lição">
            ✕
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-stone-500 dark:text-stone-400">
              📚 {lesson.chapter} · lição {lessonIndex + 1} de {BASIC_LESSONS.length}
            </p>
            <h2 className="truncate text-lg font-bold">{lesson.title}</h2>
          </div>
        </div>
        <div className="mb-3 flex gap-1" aria-label={`Passo ${Math.min(index + 1, lesson.steps.length)} de ${lesson.steps.length}`}>
          {lesson.steps.map((_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < index ? 'bg-emerald-600' : i === index ? 'bg-emerald-300' : 'bg-stone-300 dark:bg-stone-700'}`} />
          ))}
        </div>
        {finished ? (
          <section className="space-y-3 rounded-xl bg-white p-5 text-center shadow dark:bg-stone-800">
            <p className="text-4xl">🎉</p>
            <h3 className="text-xl font-bold">Lição concluída!</h3>
            <p>{lesson.title}: feito.</p>
            <div className="flex flex-col gap-2">
              {next && (
                <button onClick={() => start(next.id)} className="rounded-lg bg-emerald-600 py-2.5 font-semibold text-white hover:bg-emerald-700" autoFocus>
                  Próxima lição: {next.title} →
                </button>
              )}
              <button onClick={close} className="rounded-lg bg-stone-200 py-2.5 font-semibold hover:bg-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600">
                Voltar
              </button>
            </div>
          </section>
        ) : (
          <StepBoard
            key={`${lesson.id}:${index}`}
            step={lesson.steps[index]}
            onDone={() => {
              if (index + 1 >= lesson.steps.length) {
                complete(lesson.id);
                feedback('fim');
              }
              setIndex(index + 1);
            }}
          />
        )}
      </div>
    </div>
  );
}
