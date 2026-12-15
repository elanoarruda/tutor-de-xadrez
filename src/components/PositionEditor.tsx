import { useEffect, useMemo, useRef, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import type { Square } from 'chess.js';
import { useUi } from '../store/uiStore';
import { selectFen, useGame } from '../store/gameStore';
import { useExercise } from '../store/exerciseStore';
import { usePuzzles } from '../store/puzzleStore';
import { useAnalysis } from '../store/analysisStore';
import { getPref } from '../store/persistence';
import { BOT_LEVELS } from '../engine/bot';
import { copyText } from '../lib/clipboard';
import { START_FEN } from '../lib/game';
import { EMPTY_FEN, fenToState, placePiece, possibleCastling, stateToFen, validatePosition, type EditorState, type PieceCode } from '../lib/editor';

const GLYPH: Record<string, string> = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
const NAMES: Record<string, string> = { K: 'rei', Q: 'dama', R: 'torre', B: 'bispo', N: 'cavalo', P: 'peão' };
const ORDER = ['K', 'Q', 'R', 'B', 'N', 'P'] as const;

/** Montar posição: escolha a peça na paleta e clique nas casas; arraste para mover, arraste para fora para tirar. */
export default function PositionEditor() {
  const open = useUi((s) => s.editorOpen);
  const setOpen = useUi((s) => s.setEditorOpen);
  const currentFen = useGame(selectFen);
  const [st, setSt] = useState<EditorState>(() => fenToState(START_FEN));
  const [selected, setSelectedState] = useState<PieceCode | null>('wP');
  // Ref para cliques rápidos sempre usarem a peça escolhida por último
  const selectedRef = useRef<PieceCode | null>('wP');
  const setSelected = (p: PieceCode | null) => {
    selectedRef.current = p;
    setSelectedState(p);
  };
  const [flipped, setFlipped] = useState(false);
  const [fenText, setFenText] = useState('');
  const [fenError, setFenError] = useState('');
  const [copied, setCopied] = useState(false);
  const [vsColor, setVsColor] = useState<'w' | 'b'>('w');
  const [level, setLevel] = useState(3);

  // Ao abrir, começa da posição que está no tabuleiro
  useEffect(() => {
    if (!open) return;
    const s = fenToState(currentFen);
    setSt(s);
    setVsColor(s.turn);
    setFenError('');
    getPref('computer')
      .then((p) => p && setLevel(p.level))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const fen = useMemo(() => stateToFen(st), [st]);
  const errors = useMemo(() => validatePosition(fen), [fen]);
  const canCastle = possibleCastling(st.placement);
  useEffect(() => setFenText(fen), [fen]);

  if (!open) return null;

  const update = (patch: Partial<EditorState>) => setSt((s) => ({ ...s, ...patch }));
  const leaveTraining = () => {
    useExercise.setState({ active: false, finished: false });
    usePuzzles.setState({ active: false, finished: false });
    useAnalysis.setState({ hint: { key: '', level: 0 } });
  };
  const startFree = () => {
    leaveTraining();
    useGame.getState().newGame('livre', fen);
    setOpen(false);
  };
  const startVsComputer = () => {
    leaveTraining();
    useGame.getState().startComputerGame(vsColor, level, fen);
    setOpen(false);
  };
  const loadFen = (text: string) => {
    setFenText(text);
    const parts = text.trim().split(/\s+/);
    if (parts[0]?.split('/').length !== 8) return setFenError('FEN incompleto.');
    try {
      const full = parts.length >= 2 ? `${parts[0]} ${parts[1]} ${parts[2] ?? '-'} - 0 1` : `${parts[0]} w - - 0 1`;
      setSt(fenToState(full));
      setFenError('');
    } catch {
      setFenError('FEN inválido.');
    }
  };

  const chip = (active: boolean) =>
    `flex h-10 w-10 items-center justify-center rounded-lg border-2 text-2xl leading-none ${active ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50' : 'border-transparent bg-stone-100 dark:bg-stone-900'}`;
  const small = 'rounded-lg bg-stone-200 px-2.5 py-1.5 text-xs font-medium hover:bg-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={() => setOpen(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="editor-titulo"
        className="max-h-[95vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white p-4 text-sm shadow-xl sm:rounded-2xl dark:bg-stone-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 id="editor-titulo" className="text-lg font-bold">
            ✏️ Montar posição
          </h2>
          <button onClick={() => setOpen(false)} className="rounded-lg px-3 py-1 hover:bg-stone-100 dark:hover:bg-stone-700" aria-label="Fechar">
            ✕
          </button>
        </div>
        <p className="mb-3 text-stone-600 dark:text-stone-300">
          Escolha uma peça e clique nas casas. Clique de novo com a mesma peça para tirar. Arraste para mover; arraste para fora do tabuleiro para
          remover.
        </p>

        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_15rem]">
          <div>
            <div className="mx-auto w-full max-w-[28rem]">
              <Chessboard
                id="editor"
                position={st.placement}
                boardOrientation={flipped ? 'black' : 'white'}
                onSquareClick={(sq) => setSt((s) => ({ ...s, placement: placePiece(s.placement, sq, selectedRef.current) }))}
                onPieceDrop={(from, to, piece) => {
                  setSt((s) => {
                    const next = { ...s.placement };
                    delete next[from];
                    next[to] = piece as PieceCode;
                    return { ...s, placement: next };
                  });
                  return true;
                }}
                dropOffBoardAction="trash"
                onPieceDropOffBoard={(from: Square) =>
                  setSt((s) => {
                    const next = { ...s.placement };
                    delete next[from];
                    return { ...s, placement: next };
                  })
                }
                customDarkSquareStyle={{ backgroundColor: '#b58863' }}
                customLightSquareStyle={{ backgroundColor: '#f0d9b5' }}
                customBoardStyle={{ borderRadius: '6px' }}
                animationDuration={0}
                arePremovesAllowed={false}
                areArrowsAllowed={false}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <p className="mb-1 font-semibold">Peças</p>
              {(['w', 'b'] as const).map((c) => (
                <div key={c} className="mb-1 flex gap-1">
                  {ORDER.map((t) => {
                    const code = `${c}${t}` as PieceCode;
                    return (
                      <button
                        key={code}
                        onClick={() => setSelected(code)}
                        className={chip(selected === code)}
                        aria-pressed={selected === code}
                        aria-label={`${NAMES[t]} ${c === 'w' ? 'branco' : 'preto'}`}
                        title={`${NAMES[t]} ${c === 'w' ? 'branco' : 'preto'}`}
                      >
                        <span className={c === 'w' ? 'text-white [text-shadow:0_0_1px_#000,0_0_2px_#000]' : 'text-stone-900 dark:text-stone-100'}>
                          {GLYPH[t]}
                          {'︎'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
              <button onClick={() => setSelected(null)} className={`${chip(selected === null)} w-auto px-3 text-sm`} aria-pressed={selected === null}>
                🧽 Apagar
              </button>
            </div>

            <div>
              <p className="mb-1 font-semibold">Vez de jogar</p>
              <div className="flex gap-2">
                {(['w', 'b'] as const).map((c) => (
                  <label key={c} className="flex items-center gap-1">
                    <input type="radio" name="vez" checked={st.turn === c} onChange={() => update({ turn: c })} className="accent-emerald-600" />
                    {c === 'w' ? 'Brancas' : 'Pretas'}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1 font-semibold">Roque permitido</p>
              <div className="grid grid-cols-2 gap-1 text-xs">
                {(
                  [
                    ['K', 'Brancas O-O'],
                    ['Q', 'Brancas O-O-O'],
                    ['k', 'Pretas O-O'],
                    ['q', 'Pretas O-O-O'],
                  ] as const
                ).map(([k, label]) => (
                  <label key={k} className={`flex items-center gap-1 ${canCastle[k] ? '' : 'opacity-40'}`}>
                    <input
                      type="checkbox"
                      disabled={!canCastle[k]}
                      checked={st.castling[k] && canCastle[k]}
                      onChange={(e) => update({ castling: { ...st.castling, [k]: e.target.checked } })}
                      className="accent-emerald-600"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => setSt(fenToState(START_FEN))} className={small}>
                Posição inicial
              </button>
              <button onClick={() => setSt(fenToState(EMPTY_FEN))} className={small}>
                Limpar
              </button>
              <button onClick={() => setFlipped(!flipped)} className={small}>
                ⇅ Girar
              </button>
            </div>
          </div>
        </div>

        <div className="mt-3 space-y-1">
          <label className="block text-xs font-semibold" htmlFor="editor-fen">
            FEN (cole aqui para carregar uma posição)
          </label>
          <div className="flex gap-2">
            <input
              id="editor-fen"
              value={fenText}
              onChange={(e) => loadFen(e.target.value)}
              spellCheck={false}
              className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-stone-50 px-2 py-1.5 font-mono text-xs dark:border-stone-600 dark:bg-stone-900"
            />
            <button
              onClick={async () => {
                if (await copyText(fen)) {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }
              }}
              className={small}
            >
              {copied ? '✓ Copiado' : '📋 Copiar'}
            </button>
          </div>
          {fenError && <p className="text-xs text-red-600">{fenError}</p>}
        </div>

        {errors.length > 0 && (
          <ul className="mt-3 list-disc space-y-0.5 rounded-lg bg-red-50 p-3 pl-7 text-red-900 dark:bg-red-950/40 dark:text-red-200" role="alert">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-stone-200 p-3 dark:border-stone-700">
            <p className="mb-2 font-semibold">Analisar e jogar pelos dois lados</p>
            <p className="mb-2 text-xs text-stone-500 dark:text-stone-400">Tabuleiro livre a partir desta posição, com análise, dicas e "Ver melhor lance".</p>
            <button disabled={errors.length > 0} onClick={startFree} className="w-full rounded-lg bg-emerald-600 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
              ✓ OK, começar daqui
            </button>
          </div>
          <div className="rounded-lg border border-stone-200 p-3 dark:border-stone-700">
            <p className="mb-2 font-semibold">Jogar contra o computador daqui</p>
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
              Você joga com
              {(['w', 'b'] as const).map((c) => (
                <label key={c} className="flex items-center gap-1">
                  <input type="radio" name="vs-cor" checked={vsColor === c} onChange={() => setVsColor(c)} className="accent-emerald-600" />
                  {c === 'w' ? 'brancas' : 'pretas'}
                </label>
              ))}
              <select value={level} onChange={(e) => setLevel(Number(e.target.value))} className="rounded border border-stone-300 bg-white px-1 py-0.5 dark:border-stone-600 dark:bg-stone-800">
                {BOT_LEVELS.map((l) => (
                  <option key={l.level} value={l.level}>
                    Nível {l.level} · {l.name}
                  </option>
                ))}
              </select>
            </div>
            <button disabled={errors.length > 0} onClick={startVsComputer} className="w-full rounded-lg bg-stone-200 py-2 font-semibold hover:bg-stone-300 disabled:opacity-50 dark:bg-stone-700 dark:hover:bg-stone-600">
              ▶ Jogar contra o computador
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
