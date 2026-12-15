import type { PlyRecord } from '../lib/game';
import type { MoveReview } from '../coach/review';
import { sanPt } from '../lib/notation';
import { explainMistake } from '../coach/explainMistake';
import { positionalFindings } from '../coach/positional';
import { isMistake, isSerious } from '../coach/classify';

const PIECE: Record<string, string> = { R: 'rei', D: 'dama', T: 'torre', B: 'bispo', C: 'cavalo' };
const SAN_RE = /^([RDTBC])?([a-h])?([1-8])?(x)?([a-h][1-8])(?:=([DTBC]))?([+#])?$/;

/** Lance em notação brasileira → fala: "Tc6+" → "torre c6, xeque"; "exd5" → "peão de e captura em d5". */
export function sanToSpeech(san: string): string {
  const clean = san.replace(/[!?]+$/, '');
  const suffix = (s: string) => (s.endsWith('#') ? ', xeque-mate' : s.endsWith('+') ? ', xeque' : '');
  if (clean.startsWith('O-O-O')) return `roque grande${suffix(clean)}`;
  if (clean.startsWith('O-O')) return `roque pequeno${suffix(clean)}`;
  const m = SAN_RE.exec(clean);
  if (!m) return clean;
  const [, piece, fromFile, , capture, to, promo, check] = m;
  let out: string;
  if (piece) out = capture ? `${PIECE[piece]} captura em ${to}` : `${PIECE[piece]} ${to}`;
  else out = capture ? `peão de ${fromFile} captura em ${to}` : `peão ${to}`;
  if (promo) out += `, promove a ${PIECE[promo]}`;
  if (check === '#') out += ', xeque-mate';
  else if (check === '+') out += ', xeque';
  return out;
}

/** É um lance (e não só uma casa citada no texto)? Tem peça, captura, xeque ou promoção. */
function looksLikeMove(tok: string): boolean {
  return /^O-O(-O)?[+#]?$/.test(tok) || (SAN_RE.test(tok) && /[RDTBCx+#=]/.test(tok));
}

/** Prepara um texto do tutor para ser falado. */
export function speechify(text: string): string {
  return (
    text
      // "Tc6+ (torre para c6, com xeque)" / "a6 (peão para a6)" → só a descrição por extenso
      .replace(/(\S+) \(([^()]*)\)/g, (full, tok: string, desc: string) => {
        const t = tok.replace(/[.,]$/, '');
        return looksLikeMove(t) || (SAN_RE.test(t) && /^(peão|rei|dama|torre|bispo|cavalo|roque)/.test(desc)) ? desc : full;
      })
      // Números de lance ("39. Tc6+", "38... Rf6"): só quando vem um lance em seguida
      .replace(/\b\d+\.{1,3}\s?(?=O-O|[RDTBC]?[a-h]?[1-8]?x?[a-h][1-8])/g, '')
      // Lances restantes em notação
      .replace(/[A-Za-z0-9=+#-]+/g, (tok) => (looksLikeMove(tok) ? sanToSpeech(tok) : tok))
      // Símbolos e emojis
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B00}-\u{2BFF}]/gu, '')
      .replace(/\?\?|\?!|!!/g, '')
      .replace(/%/g, ' por cento')
      .replace(/−/g, 'menos ')
      .replace(/[—–]/g, ',')
      .replace(/\s+([,.;:])/g, '$1')
      .replace(/\.{2,}/g, '.')
      .replace(/\s{2,}/g, ' ')
      // Maiúscula depois de ponto final (após cortes de trechos)
      .replace(/(\.\s+)([a-zà-ú])/g, (_m, p: string, c: string) => p + c.toUpperCase())
      .trim()
  );
}

const CLASS_SPOKEN: Record<MoveReview['cls'], string> = {
  capivarada: 'Capivarada!',
  erro: 'Erro.',
  'chance-perdida': 'Chance perdida.',
  imprecisao: 'Imprecisão.',
  melhor: 'Melhor lance!',
  excelente: 'Excelente.',
  bom: 'Bom lance.',
  livro: 'Lance de livro.',
};

/** Primeiras `n` frases de um texto. */
function firstSentences(text: string, n: number): string {
  const parts = text.match(/[^.!?]+[.!?]+/g) ?? [text];
  return parts.slice(0, n).join(' ').trim();
}

/** Roteiro falado de um lance da revisão. */
export function moveScript(
  r: MoveReview,
  moves: PlyRecord[],
  opts: { detail?: 'curto' | 'completo'; leftBook?: boolean; opening?: string; hideReply?: boolean } = {},
): string {
  const detail = opts.detail ?? 'completo';
  const side = r.move.color === 'w' ? 'brancas' : 'pretas';
  const parts: string[] = [`Lance ${r.move.moveNumber} das ${side}: ${sanToSpeech(sanPt(r.move.san))}.`, CLASS_SPOKEN[r.cls]];
  const serious = isMistake(r.cls);
  if (serious) {
    const e = explainMistake(r, moves, { hideReply: opts.hideReply });
    // Sem a "Sequência: ..." (comprida demais para ouvir); "39. Tc6+ — Desvio: ..." vira frase natural
    const why = e.why
      .replace(/Sequência:.*?—\s*/g, '')
      .replace(/Sequência:[^.]*\.?/g, '')
      .replace(/^(\d+\.{1,3}\s\S+)\s—\s/, 'O adversário responde com $1. ')
      .trim();
    // Limpa antes de cortar em frases (o "." de "39." não é fim de frase)
    parts.push(firstSentences(speechify(why), detail === 'curto' ? 1 : 2));
    if (e.better) parts.push(`Melhor era ${e.better.text}.`);
    if (detail === 'completo' && isSerious(r.cls)) parts.push(e.principle);
  } else if (r.cls === 'livro' && opts.opening) {
    parts.push(opts.opening + '.');
  } else if (detail === 'completo') {
    const good = positionalFindings(moves, r.ply - 1).find((f) => f.good);
    if (good) parts.push(good.what);
  }
  if (opts.leftBook) parts.push('Aqui a partida saiu da teoria.');
  return speechify(parts.join(' '));
}

/** Momentos principais: erros, capivaradas e a saída da teoria (índices dos lances). */
export function keyMoments(reviews: (MoveReview | null)[], leftBookPly: number | null): number[] {
  const out = new Set<number>();
  reviews.forEach((r, i) => {
    if (r && isSerious(r.cls)) out.add(i);
  });
  if (leftBookPly !== null) out.add(leftBookPly);
  return [...out].sort((a, b) => a - b);
}

/** Abertura da narração. */
export function introScript(opts: { opening?: string; accuracy: { w: number | null; b: number | null }; moments: number; mode: 'principais' | 'todos' }): string {
  const parts = ['Revisão da partida.'];
  if (opts.opening) parts.push(`Abertura: ${opts.opening}.`);
  if (opts.accuracy.w !== null && opts.accuracy.b !== null)
    parts.push(`Precisão: brancas ${Math.round(opts.accuracy.w)}%, pretas ${Math.round(opts.accuracy.b)}%.`);
  if (opts.mode === 'principais')
    parts.push(opts.moments ? `Vamos ver os ${opts.moments} momentos principais.` : 'Não houve erros graves nesta partida. Parabéns!');
  return speechify(parts.join(' '));
}
