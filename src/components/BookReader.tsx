import { useMemo, useRef, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import { useUi } from '../store/uiStore';
import { useGame } from '../store/gameStore';
import { getPref, setPref } from '../store/persistence';
import { START_FEN } from '../lib/game';
import { fenToState, placePiece, possibleCastling, stateToFen, validatePosition, type EditorState, type PieceCode, type Placement } from '../lib/editor';
import { apply, cells as cellsOf, classifyAll, enforceRules, homography, learn, propagate, synthTemplates, toGray, toPlacement, warpBoard, type Cell, type Label, type PieceRaster, type Pt, type Template } from '../book/vision';
import { rastersFrom, SAMPLE_FEN } from '../book/pieces';
import { lineToText, parseLine } from '../book/notation';
import { readTexts } from '../book/ocr';

type Step = 'inicio' | 'cantos' | 'posicao' | 'lances';

const MAX_SIDE = 1600;
// \uFE0E: desenho de texto (sem ele, alguns aparelhos mostram o peão como emoji colorido)
const GLYPH: Record<string, string> = { K: '♚\uFE0E', Q: '♛\uFE0E', R: '♜\uFE0E', B: '♝\uFE0E', N: '♞\uFE0E', P: '♟\uFE0E' };
const GLYPH_W: Record<string, string> = { K: '♔\uFE0E', Q: '♕\uFE0E', R: '♖\uFE0E', B: '♗\uFE0E', N: '♘\uFE0E', P: '♙\uFE0E' };
const ORDER = ['K', 'Q', 'R', 'B', 'N', 'P'] as const;

/** Abre a foto escolhida num canvas (reduzida, para ficar rápida). */
async function loadPhoto(file: File): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('Não consegui abrir essa imagem.'));
      i.src = url;
    });
    const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Casa do tabuleiro para a casa `i` da foto (linha 0 = 8ª fileira), com o diagrama girado ou não. */
function squareOf(i: number, flipped: boolean): string {
  let col = i % 8;
  let row = Math.floor(i / 8);
  if (flipped) [col, row] = [7 - col, 7 - row];
  return `${'abcdefgh'[col]}${8 - row}`;
}

/** Gira a posição 180° (diagrama impresso do ponto de vista das pretas). */
function rotate(p: Placement): Placement {
  const out: Placement = {};
  for (const [sq, piece] of Object.entries(p)) out[`${'hgfedcba'['abcdefgh'.indexOf(sq[0])]}${9 - Number(sq[1])}`] = piece;
  return out;
}

/** Botão que abre a câmera (ou a galeria) e devolve a foto. */
function PhotoButton({ label, onPhoto, className }: { label: string; onPhoto: (c: HTMLCanvasElement) => void; className: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  return (
    <>
      <button onClick={() => ref.current?.click()} className={className}>
        {label}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            setError('');
            onPhoto(await loadPhoto(f));
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Não consegui abrir essa imagem.');
          }
        }}
      />
      {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}
    </>
  );
}

/** Marcar os 4 cantos do tabuleiro na foto, com lupa enquanto arrasta. */
function CornerPicker({ photo, corners, setCorners }: { photo: HTMLCanvasElement; corners: Pt[]; setCorners: (c: Pt[]) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const url = useMemo(() => photo.toDataURL('image/jpeg', 0.85), [photo]);
  const { width: W, height: H } = photo;
  const grid = useMemo(() => {
    try {
      const Hm = homography(
        [
          [0, 0],
          [8, 0],
          [8, 8],
          [0, 8],
        ],
        corners,
      );
      const lines: [Pt, Pt][] = [];
      for (let i = 0; i <= 8; i++) {
        lines.push([apply(Hm, [i, 0]), apply(Hm, [i, 8])]);
        lines.push([apply(Hm, [0, i]), apply(Hm, [8, i])]);
      }
      return lines;
    } catch {
      return [];
    }
  }, [corners]);

  const toImage = (e: React.PointerEvent): Pt => {
    const r = box.current!.getBoundingClientRect();
    return [Math.max(0, Math.min(W, ((e.clientX - r.left) / r.width) * W)), Math.max(0, Math.min(H, ((e.clientY - r.top) / r.height) * H))];
  };
  const names = ['a8', 'h8', 'h1', 'a1'];
  const p = drag !== null ? corners[drag] : null;
  const zoom = 3;
  return (
    <div
      ref={box}
      className="relative w-full touch-none select-none overflow-hidden rounded-lg"
      style={{ aspectRatio: `${W} / ${H}` }}
      onPointerMove={(e) => {
        if (drag === null) return;
        const next = [...corners];
        next[drag] = toImage(e);
        setCorners(next);
      }}
      onPointerUp={() => setDrag(null)}
      onPointerCancel={() => setDrag(null)}
    >
      <img src={url} alt="Foto do diagrama" className="absolute inset-0 h-full w-full" draggable={false} />
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
        {grid.map(([a, b], i) => (
          <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#10b981" strokeWidth={Math.max(1.5, W / 400)} opacity={0.9} />
        ))}
      </svg>
      {corners.map(([x, y], i) => (
        <button
          key={i}
          aria-label={`Canto ${names[i]}`}
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
            setDrag(i);
          }}
          className="absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-emerald-600/80 text-[10px] font-bold text-white shadow"
          style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
        >
          {names[i]}
        </button>
      ))}
      {p && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-2 h-28 w-28 overflow-hidden rounded-full border-4 border-white shadow-lg ${p[0] < W / 2 ? 'right-2' : 'left-2'}`}
          style={{
            backgroundImage: `url(${url})`,
            backgroundRepeat: 'no-repeat',
            backgroundSize: `${(box.current?.clientWidth ?? 300) * zoom}px auto`,
            backgroundPosition: `${-(p[0] / W) * (box.current?.clientWidth ?? 300) * zoom + 56}px ${-(p[1] / H) * (box.current?.clientHeight ?? 300) * zoom + 56}px`,
          }}
        >
          <span className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-red-600" />
        </div>
      )}
    </div>
  );
}

/** "Ler livro": foto do diagrama → posição; foto (ou texto) dos lances → partida no tabuleiro para estudar. */
export default function BookReader() {
  const setOpen = useUi((s) => s.setBookOpen);
  const [step, setStep] = useState<Step>('inicio');
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  const [corners, setCorners] = useState<Pt[]>([]);
  const [busy, setBusy] = useState('');
  const [st, setSt] = useState<EditorState>(() => fenToState(START_FEN));
  const [flipped, setFlipped] = useState(false);
  const [seen, setSeen] = useState<Cell[] | null>(null);
  const [selected, setSelected] = useState<PieceCode | null>('wP');
  const [text, setText] = useState('');
  const [ocrMsg, setOcrMsg] = useState('');
  const [back, setBack] = useState<Step>('inicio');
  const sample = useRef<HTMLDivElement>(null);
  const rasters = useRef<PieceRaster[] | null>(null);
  // Reconhecimento atual: modelos desta foto e casas que a pessoa corrigiu
  const locked = useRef(new Set<number>());
  const [fixedMsg, setFixedMsg] = useState('');

  const close = () => setOpen(false);
  const fen = useMemo(() => stateToFen({ ...st, castling: possibleCastling(st.placement) }), [st]);
  const errors = useMemo(() => validatePosition(fen), [fen]);
  const parsed = useMemo(() => (step === 'lances' ? parseLine(fen, text) : null), [step, fen, text]);

  function startPhoto(c: HTMLCanvasElement) {
    setPhoto(c);
    const mx = c.width * 0.12;
    const my = c.height * 0.12;
    const side = Math.min(c.width - 2 * mx, c.height - 2 * my);
    const x0 = (c.width - side) / 2;
    const y0 = (c.height - side) / 2;
    setCorners([
      [x0, y0],
      [x0 + side, y0],
      [x0 + side, y0 + side],
      [x0, y0 + side],
    ]);
    setStep('cantos');
  }

  async function runRecognition() {
    if (!photo) return;
    setBusy('Reconhecendo as peças…');
    await new Promise((r) => setTimeout(r, 30));
    try {
      if (!rasters.current) rasters.current = await rastersFrom(sample.current!);
      const ctx = photo.getContext('2d', { willReadFrequently: true })!;
      const img = ctx.getImageData(0, 0, photo.width, photo.height);
      const board = warpBoard(toGray(img.data, photo.width, photo.height), corners);
      const learned = ((await getPref('bookVision').catch(() => undefined)) ?? []) as Template[];
      const cs = cellsOf(board);
      const median = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
      const templates = [
        ...synthTemplates(rasters.current, median(cs.filter((c) => !c.dark).map((c) => c.bg)), median(cs.filter((c) => c.dark).map((c) => c.bg))),
        ...learned,
      ];
      locked.current = new Set();
      const labels = enforceRules(classifyAll(cs, templates));
      setSeen(cs);
      setFlipped(false);
      setFixedMsg('');
      setSt({ placement: toPlacement(labels) as Placement, turn: 'w', castling: { K: false, Q: false, k: false, q: false } });
      setStep('posicao');
    } catch (e) {
      setBusy('');
      alert(`Não consegui reconhecer: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    setBusy('');
  }

  /** Guarda as casas como a pessoa deixou (o app aprende o estilo do livro). */
  async function rememberCorrections() {
    if (!seen) return;
    const placement = flipped ? rotate(st.placement) : st.placement;
    const truth: Label[] = seen.map((c) => placement[`${'abcdefgh'[c.col]}${8 - c.row}`] ?? 'empty');
    const old = ((await getPref('bookVision').catch(() => undefined)) ?? []) as Template[];
    await setPref('bookVision', learn(old, seen, truth)).catch(() => {});
  }

  async function readMoves(c: HTMLCanvasElement) {
    setOcrMsg('Preparando o leitor de texto…');
    try {
      const texts = await readTexts(c, (s, p) => setOcrMsg(`${s}… ${Math.round(p * 100)}%`));
      // Fica com a leitura que dá mais lances legais a partir do que já está escrito
      const score = (t: string) => {
        const r = parseLine(fen, text.trim() ? `${text}\n${t}` : t);
        return r.sans.length * 10 - r.fixed;
      };
      const t = texts.reduce((a, b) => (score(b) > score(a) ? b : a));
      setText((old) => (old.trim() ? `${old.trim()}\n${t.trim()}` : t.trim()));
      setOcrMsg('');
    } catch (e) {
      setOcrMsg(`Não consegui ler o texto (${e instanceof Error ? e.message : String(e)}). Você pode digitar os lances.`);
    }
  }

  function study() {
    if (!parsed) return;
    const c = new Chess(parsed.fen);
    for (const s of parsed.sans) c.move(s);
    c.setHeader('Event', 'Livro');
    const err = useGame.getState().importPgn(c.pgn());
    if (err) return alert(err);
    useUi.getState().setTab('lances');
    close();
  }

  const btn = 'w-full rounded-lg py-2.5 font-semibold active:scale-[0.98] disabled:opacity-50';
  const primary = `${btn} bg-emerald-600 text-white hover:bg-emerald-700`;
  const secondary = `${btn} bg-stone-200 hover:bg-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600`;
  const chip = (active: boolean) =>
    `flex h-10 w-10 items-center justify-center rounded-lg border-2 text-2xl leading-none ${active ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50' : 'border-transparent bg-stone-100 dark:bg-stone-900'}`;

  return (
    <div role="dialog" aria-modal="true" aria-label="Ler livro" className="fixed inset-0 z-50 overflow-y-auto bg-stone-100 dark:bg-stone-900">
      {/* Tabuleiro escondido: de onde saem os desenhos das peças usados para reconhecer o diagrama */}
      <div ref={sample} aria-hidden="true" className="pointer-events-none fixed -left-[9999px] top-0 w-[320px]">
        <Chessboard id="amostra-pecas" position={SAMPLE_FEN} boardWidth={320} arePiecesDraggable={false} animationDuration={0} />
      </div>

      <div className="mx-auto max-w-lg space-y-3 p-3 pb-10">
        <div className="flex items-center gap-2">
          <button onClick={close} className="rounded-lg px-2 py-1 text-sm font-medium hover:bg-stone-200 dark:hover:bg-stone-800" aria-label="Fechar">
            ✕
          </button>
          <h2 className="flex-1 text-lg font-bold">📖 Ler livro</h2>
          <span className="text-xs text-stone-500 dark:text-stone-400">
            {{ inicio: '1', cantos: '2', posicao: '3', lances: '4' }[step]} de 4
          </span>
        </div>

        {step === 'inicio' && (
          <section className="space-y-3 rounded-xl bg-white p-4 shadow dark:bg-stone-800">
            <p>Fotografe um diagrama do livro. Depois você confere as peças, adiciona os lances (por foto ou digitando) e estuda tudo no tabuleiro.</p>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Dica: foto de cima, com boa luz e o diagrama ocupando boa parte da tela. Tudo é feito no seu aparelho.
            </p>
            <PhotoButton label="📷 Fotografar diagrama" onPhoto={startPhoto} className={primary} />
            <button
              onClick={() => {
                setSeen(null);
                setSt(fenToState(START_FEN));
                setBack('inicio');
                setStep('lances');
              }}
              className={secondary}
            >
              ♙ Partida desde o início (sem diagrama)
            </button>
            <button
              onClick={() => {
                setSeen(null);
                setSt({ placement: {}, turn: 'w', castling: { K: false, Q: false, k: false, q: false } });
                setStep('posicao');
              }}
              className={secondary}
            >
              ✏️ Montar o diagrama à mão
            </button>
          </section>
        )}

        {step === 'cantos' && photo && (
          <section className="space-y-3 rounded-xl bg-white p-4 shadow dark:bg-stone-800">
            <p className="font-semibold">Arraste os 4 círculos até os cantos do tabuleiro.</p>
            <p className="text-sm text-stone-500 dark:text-stone-400">As linhas verdes devem cair em cima das casas. a8 é o canto de cima à esquerda (lado das pretas).</p>
            <CornerPicker photo={photo} corners={corners} setCorners={setCorners} />
            <button onClick={runRecognition} disabled={!!busy} className={primary}>
              {busy || 'Reconhecer as peças →'}
            </button>
            <PhotoButton label="📷 Tirar outra foto" onPhoto={startPhoto} className={secondary} />
          </section>
        )}

        {step === 'posicao' && (
          <section className="space-y-3 rounded-xl bg-white p-4 shadow dark:bg-stone-800">
            <p className="font-semibold">{seen ? 'Confira as peças e corrija o que estiver errado.' : 'Monte o diagrama.'}</p>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Escolha uma peça e toque na casa. Toque de novo com a mesma peça para tirar.
              {seen && ' Suas correções ensinam o app a reconhecer melhor os diagramas deste livro.'}
            </p>
            <Chessboard
              id="livro"
              position={st.placement}
              onSquareClick={(sq) => {
                const next = placePiece(st.placement, sq, selected);
                if (!seen) return setSt((s) => ({ ...s, placement: next }));
                // A correção vale também para as casas com a mesma peça impressa nesta foto
                const i = seen.findIndex((_, k) => squareOf(k, flipped) === sq);
                // O que a pessoa já tinha mudado no tabuleiro conta como certo
                const current = seen.map((_, k) => (st.placement[squareOf(k, flipped)] as Label | undefined) ?? 'empty');
                locked.current.add(i);
                const labels = propagate(seen, current, locked.current, i, (next[sq] as Label | undefined) ?? 'empty');
                // Rei a mais (a paleta tira o rei antigo da mesma cor)
                for (const [q, p] of Object.entries(st.placement)) if (q !== sq && p === next[sq] && p[1] === 'K') labels[seen.findIndex((_, k) => squareOf(k, flipped) === q)] = 'empty';
                const placement = toPlacement(labels, flipped) as Placement;
                const changed = Object.keys({ ...placement, ...st.placement }).filter((q) => q !== sq && placement[q] !== st.placement[q]).length;
                setFixedMsg(changed ? `Corrigi também ${changed} ${changed === 1 ? 'casa parecida' : 'casas parecidas'}.` : '');
                setSt((s) => ({ ...s, placement }));
              }}
              arePiecesDraggable={false}
              customDarkSquareStyle={{ backgroundColor: '#b58863' }}
              customLightSquareStyle={{ backgroundColor: '#f0d9b5' }}
              customBoardStyle={{ borderRadius: '6px' }}
              animationDuration={0}
            />
            <div className="space-y-1">
              {(['w', 'b'] as const).map((c) => (
                <div key={c} className="flex flex-wrap gap-1">
                  {ORDER.map((t) => {
                    const code = `${c}${t}` as PieceCode;
                    return (
                      <button
                        key={code}
                        onClick={() => setSelected(code)}
                        aria-pressed={selected === code}
                        aria-label={`${c === 'w' ? 'Branca' : 'Preta'}: ${t}`}
                        className={chip(selected === code)}
                        style={{ color: '#1c1917' }}
                      >
                        {(c === 'w' ? GLYPH_W : GLYPH)[t]}
                      </button>
                    );
                  })}
                  {c === 'w' && (
                    <button onClick={() => setSelected(null)} aria-pressed={selected === null} aria-label="Apagar" className={chip(selected === null)}>
                      🧽
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              <div className="flex overflow-hidden rounded-lg border border-stone-300 dark:border-stone-600">
                {(['w', 'b'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setSt((s) => ({ ...s, turn: t }))}
                    aria-pressed={st.turn === t}
                    className={`px-3 py-1.5 ${st.turn === t ? 'bg-emerald-600 text-white' : ''}`}
                  >
                    {t === 'w' ? 'Brancas jogam' : 'Pretas jogam'}
                  </button>
                ))}
              </div>
              <button
                onClick={() => {
                  setFlipped((f) => !f);
                  setSt((s) => ({ ...s, placement: rotate(s.placement) }));
                }}
                className="rounded-lg bg-stone-200 px-3 py-1.5 dark:bg-stone-700"
                title="Para diagramas impressos do lado das pretas"
              >
                🔄 Girar diagrama
              </button>
            </div>
            {fixedMsg && (
              <p className="rounded-lg bg-emerald-50 p-2 text-sm text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100" aria-live="polite">
                ✨ {fixedMsg}
              </p>
            )}
            {errors.length > 0 && (
              <ul className="list-inside list-disc rounded-lg bg-orange-50 p-3 text-sm dark:bg-orange-950/40">
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
            <button
              onClick={() => {
                void rememberCorrections();
                setBack('posicao');
                setStep('lances');
              }}
              disabled={errors.length > 0}
              className={primary}
            >
              Posição certa: adicionar os lances →
            </button>
            {seen && (
              <button onClick={() => setStep('cantos')} className={secondary}>
                ← Ajustar os cantos de novo
              </button>
            )}
          </section>
        )}

        {step === 'lances' && parsed && (
          <section className="space-y-3 rounded-xl bg-white p-4 shadow dark:bg-stone-800">
            <div className="mx-auto w-40">
              <Chessboard id="livro-mini" position={fen} arePiecesDraggable={false} animationDuration={0} showBoardNotation={false} />
            </div>
            <p className="font-semibold">Agora os lances do livro.</p>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Fotografe o trecho com os lances ou digite. Vale notação em português (Cf3, Bc4, O-O) ou em inglês (Nf3). Variantes entre parênteses são ignoradas.
            </p>
            <PhotoButton label="📷 Fotografar os lances" onPhoto={readMoves} className={secondary} />
            {ocrMsg && <p className="text-sm text-stone-600 dark:text-stone-300" aria-live="polite">{ocrMsg}</p>}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              spellCheck={false}
              placeholder="Ex.: 1.e4 e5 2.Cf3 Cc6 3.Bb5"
              aria-label="Lances"
              className="w-full rounded-lg border border-stone-300 bg-white p-2 font-mono text-sm dark:border-stone-600 dark:bg-stone-900"
            />
            {text.trim() && (
              <div className="space-y-1 rounded-lg bg-stone-100 p-3 text-sm dark:bg-stone-900" aria-live="polite">
                <p className="font-semibold">
                  {parsed.sans.length ? `✓ ${parsed.sans.length} ${parsed.sans.length === 1 ? 'lance entendido' : 'lances entendidos'}` : 'Nenhum lance entendido ainda.'}
                  {parsed.fixed > 0 && <span className="font-normal"> ({parsed.fixed} corrigido{parsed.fixed > 1 ? 's' : ''} pela posição: confira)</span>}
                </p>
                {parsed.sans.length > 0 && <p className="font-mono">{lineToText(parsed.fen, parsed.sans)}</p>}
                {parsed.error && (
                  <p className="text-orange-800 dark:text-orange-300">
                    Parei em <strong>“{parsed.error.token}”</strong>: {parsed.error.reason === 'lance ilegal ou ilegível' ? 'lance impossível nesta posição ou ilegível' : parsed.error.reason}. Corrija o texto a partir daí
                    {parsed.sans.length ? ', ou estude só até aqui.' : '.'}
                  </p>
                )}
              </div>
            )}
            <button onClick={study} className={primary}>
              {parsed.sans.length ? `Estudar no tabuleiro (${parsed.sans.length} lances) →` : 'Estudar a posição no tabuleiro →'}
            </button>
            <button onClick={() => setStep(back)} className={secondary}>
              ← Voltar
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
