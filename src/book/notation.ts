/**
 * Leitura de lances escritos em livros (ou lidos de uma foto): notação em português (R D T B C),
 * em inglês (K Q R B N) ou com figurinhas (♘). Cada lance só é aceito se for legal na posição,
 * o que corrige boa parte dos erros de leitura da câmera.
 */
import { Chess, type Move } from 'chess.js';

export type Lang = 'pt' | 'en';

export interface ParsedLine {
  /** Lances em SAN (inglês), prontos para o tabuleiro. */
  sans: string[];
  /** Posição de partida (a vez pode ter sido corrigida pelo texto, ex.: "12...Cf6"). */
  fen: string;
  lang: Lang;
  /** Onde a leitura parou, se parou antes do fim. */
  error: { token: string; index: number; reason: string } | null;
  /** Lances que só foram entendidos com correção (peça ilegível, letra trocada). */
  fixed: number;
}

const FIGURINE: Record<string, string> = { '♔': 'K', '♚': 'K', '♕': 'Q', '♛': 'Q', '♖': 'R', '♜': 'R', '♗': 'B', '♝': 'B', '♘': 'N', '♞': 'N', '♙': '', '♟': '' };
const PT: Record<string, string> = { R: 'K', D: 'Q', T: 'R', B: 'B', C: 'N', P: '' };
const EN: Record<string, string> = { K: 'K', Q: 'Q', R: 'R', B: 'B', N: 'N', P: '' };

interface Token {
  text: string;
  index: number;
}

/** Separa o texto em pedaços, tirando números de lance, comentários entre chaves e variantes entre parênteses. */
export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  let depth = 0;
  const re = /[({[]|[)}\]]|[^\s(){}[\]]+/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const t = m[0];
    if ('({['.includes(t)) depth++;
    else if (')}]'.includes(t)) depth = Math.max(0, depth - 1);
    else if (!depth) out.push({ text: t, index: m.index });
  }
  return out;
}

/** Tira número de lance colado ("12.e4", "12...Cf6"), anotações e sinais de xeque. */
function clean(raw: string): string {
  let t = raw.replace(/^\d+\s*(\.+|…)\s*/, '');
  for (const [g, l] of Object.entries(FIGURINE)) t = t.split(g).join(l);
  t = t.replace(/(e\.?p\.?)$/i, '');
  t = t.replace(/[+#‡†!?±∓⩲⩱=∞□△⨀,;:]+$/g, (m) => (/=[QRBNDTC]/.test(m) ? m : ''));
  return t.replace(/[+#‡†!?]+$/, '');
}

const RESULT = /^(1-0|0-1|½-½|1\/2-1\/2|\*)$/;
const NUMBER = /^\d+\s*(\.+|…)?$/;
/** Troca letras que a câmera confunde com números, só na posição da fileira. */
const RANK_FIX: Record<string, string> = { l: '1', I: '1', i: '1', '|': '1', S: '5', s: '5', Z: '2', z: '2', B: '8', g: '9' };

/** Encontra o lance legal que corresponde ao texto (já limpo), na língua dada. */
function match(chess: Chess, token: string, lang: Lang): { move: Move; fixed: boolean } | null {
  const legal = chess.moves({ verbose: true });
  const castle = token.replace(/0/g, 'O').replace(/o/g, 'O');
  if (/^O-?O-?O$/.test(castle)) {
    const m = legal.find((x) => x.san.startsWith('O-O-O'));
    return m ? { move: m, fixed: false } : null;
  }
  if (/^O-?O$/.test(castle)) {
    const m = legal.find((x) => x.san === 'O-O' || x.san === 'O-O+' || x.san === 'O-O#');
    return m ? { move: m, fixed: false } : null;
  }
  const map = lang === 'pt' ? PT : EN;
  const tryParse = (t: string, fixed: boolean): { move: Move; fixed: boolean } | null => {
    const r = /^([A-Z])?([a-h])?([1-8])?[x:×-]?([a-h])([1-8])(?:=?([A-Z]))?$/.exec(t);
    if (!r) return null;
    const [, p, ff, fr, tf, tr, promo] = r;
    const to = tf + tr;
    let piece: string | undefined;
    let unknownPiece = false;
    if (p) {
      if (p in map) piece = map[p];
      else unknownPiece = true;
    } else piece = '';
    const promotion = promo ? (map[promo] ?? '').toLowerCase() || undefined : undefined;
    const cands = legal.filter(
      (m) =>
        m.to === to &&
        (unknownPiece ? m.piece !== 'p' : piece === '' ? m.piece === 'p' : m.piece === piece!.toLowerCase()) &&
        (!ff || m.from[0] === ff) &&
        (!fr || m.from[1] === fr) &&
        (!m.promotion || !promotion || m.promotion === promotion),
    );
    // Promoção sem peça indicada: dama
    const pick = cands.filter((m) => !m.promotion || m.promotion === (promotion ?? 'q'));
    if (pick.length === 1) return { move: pick[0], fixed: fixed || unknownPiece };
    return null;
  };
  const direct = tryParse(token, false);
  if (direct) return direct;
  // Peça ilegível (figurinha que a câmera não entendeu): qualquer peça que possa ir para a casa
  // (só para caracteres que não são letra de peça: uma letra válida errada indica erro no texto ou na posição)
  const anyPiece = /^[^a-h\d\s]([a-h]?[1-8]?[x:×]?[a-h][1-8].*)$/.exec(token);
  if (anyPiece && !(token[0] in PT) && !(token[0] in EN)) {
    const r = tryParse(`Z${anyPiece[1]}`, true);
    if (r) return r;
  }
  // Fileira trocada por uma letra parecida
  const last = token.at(-1)!;
  if (RANK_FIX[last]) {
    const r = tryParse(token.slice(0, -1) + RANK_FIX[last], true);
    if (r) return r;
  }
  // Caractere a mais lido pela câmera ("BbS5"): só em lances mal formados, e só se a correção for única
  if (!WELL_FORMED.test(token) && token.length >= 3) {
    const found = new Map<string, Move>();
    for (let k = 0; k < token.length; k++) {
      const r = tryParse(token.slice(0, k) + token.slice(k + 1), true);
      if (r) found.set(r.move.san, r.move);
    }
    if (found.size === 1) return { move: [...found.values()][0], fixed: true };
  }
  return null;
}

const WELL_FORMED = /^([A-Z])?([a-h])?([1-8])?[x:×-]?([a-h])([1-8])(=?[A-Z])?$/;

/**
 * Parece um lance? Palavras do texto são ignoradas. A fileira pode ter uma letra que a câmera confunde
 * com número ("Bhs" = Bh5), mas então o lance precisa ter peça ou captura, para "as" e "es" não virarem a5 e e5.
 */
function looksLikeMove(t: string): boolean {
  if (/^[O0o]-?[O0o](-?[O0o])?$/.test(t)) return true;
  if (/^[^a-z\d]?[a-h]?[1-8]?[x:×-]?[a-h][1-8](=?[A-Z])?$/.test(t)) return true;
  if (/^[^a-z\d][a-h]?[1-8]?[x:×-]?[a-h][lISsZzB]$|^[a-h][x:×][a-h][lISsZzB]$/.test(t)) return true;
  // Um caractere a mais no meio ("BbS5")
  return /^[^a-z\d][a-h][^\s][1-8]$/.test(t);
}

function parseWith(fen: string, text: string, lang: Lang): ParsedLine {
  const tokens = tokenize(text);
  let start = fen;
  // "12...Cf6" no começo: é a vez das pretas
  const first = tokens.find((t) => !RESULT.test(t.text));
  if (first && /^\d+\s*(\.\.\.|…)/.test(first.text + (tokens[tokens.indexOf(first) + 1]?.text ?? ''))) start = withTurn(fen, 'b');
  const chess = new Chess(start);
  const sans: string[] = [];
  let fixed = 0;
  let error: ParsedLine['error'] = null;
  // Último número de lance visto ("12." = lance das brancas, "12..." = das pretas)
  let numbered: 'w' | 'b' | null = null;
  for (const tk of tokens) {
    const num = /^\d+\s*(\.+|…)/.exec(tk.text);
    if (num) numbered = num[1].length >= 3 || num[1] === '…' ? 'b' : 'w';
    if (RESULT.test(tk.text) || NUMBER.test(tk.text) || /^\.+$|^…$/.test(tk.text)) continue;
    const t = clean(tk.text);
    if (!t) continue;
    if (!looksLikeMove(t)) continue;
    let m = match(chess, t, lang);
    // A primeira jogada pode ser do outro lado (o diagrama não diz de quem é a vez)
    if (!m && !sans.length) {
      const other = new Chess(withTurn(chess.fen(), chess.turn() === 'w' ? 'b' : 'w'));
      const m2 = match(other, t, lang);
      if (m2) {
        start = other.fen();
        chess.load(start);
        m = m2;
      }
    }
    if (!m) {
      const missing = numbered && numbered !== chess.turn() && sans.length > 0;
      error = {
        token: tk.text,
        index: tk.index,
        reason: missing ? `falta o lance das ${chess.turn() === 'w' ? 'brancas' : 'pretas'} antes deste` : 'lance ilegal ou ilegível',
      };
      break;
    }
    chess.move(m.move.san);
    sans.push(m.move.san);
    if (m.fixed) fixed++;
    numbered = null;
  }
  return { sans, fen: start, lang, error, fixed };
}

/** Troca de quem é a vez numa FEN (sem en passant). */
export function withTurn(fen: string, turn: 'w' | 'b'): string {
  const p = fen.split(' ');
  if (p[1] === turn) return fen;
  p[1] = turn;
  p[3] = '-';
  return p.join(' ');
}

/** Lê os lances do texto a partir da posição. Testa português e inglês e fica com a leitura que vai mais longe. */
export function parseLine(fen: string, text: string, lang?: Lang): ParsedLine {
  if (lang) return parseWith(fen, text, lang);
  const pt = parseWith(fen, text, 'pt');
  const en = parseWith(fen, text, 'en');
  if (en.sans.length !== pt.sans.length) return en.sans.length > pt.sans.length ? en : pt;
  return en.fixed < pt.fixed ? en : pt;
}

/** Lances em português, com numeração, para mostrar ao aluno. */
export function lineToText(fen: string, sans: string[]): string {
  const PIECE: Record<string, string> = { K: 'R', Q: 'D', R: 'T', N: 'C', B: 'B' };
  const toPt = (s: string) => s.replace(/^[KQRNB]/, (c) => PIECE[c]).replace(/=([QRNB])/, (_, c: string) => `=${PIECE[c]}`);
  const parts = fen.split(' ');
  let n = Number(parts[5]) || 1;
  let white = parts[1] === 'w';
  const out: string[] = [];
  sans.forEach((s, i) => {
    if (white) out.push(`${n}.`);
    else if (i === 0) out.push(`${n}...`);
    out.push(toPt(s));
    if (!white) n++;
    white = !white;
  });
  return out.join(' ');
}
