import type { PlyRecord } from '../lib/game';
import { attackersOf, fileOf, kingSquare, parseBoard, rankOf, VALUE, type Board, type Color } from './attacks';

export type Phase = 'abertura' | 'meio-jogo' | 'final';

/** Material sem peões nem rei de um lado. */
function pieceMaterial(b: Board, c: Color) {
  let m = 0;
  for (const p of b.values()) if (p.c === c && p.t !== 'p' && p.t !== 'k') m += VALUE[p.t];
  return m;
}

export function gamePhase(fen: string): Phase {
  const b = parseBoard(fen);
  const fullmove = Number(fen.split(' ')[5] ?? 1);
  const queens = [...b.values()].filter((p) => p.t === 'q').length;
  const mat = pieceMaterial(b, 'w') + pieceMaterial(b, 'b');
  if (mat <= 26 || (queens === 0 && mat <= 32)) return 'final';
  // Abertura: primeiros lances e ainda há peças menores na fileira inicial
  const undeveloped = ['b1', 'g1', 'c1', 'f1', 'b8', 'g8', 'c8', 'f8'].filter((s) => {
    const p = b.get(s);
    return p && (p.t === 'n' || p.t === 'b') && (p.c === 'w') === (s[1] === '1');
  }).length;
  if (fullmove <= 12 && undeveloped >= 2) return 'abertura';
  return 'meio-jogo';
}

export type PositionalId =
  | 'desenvolve'
  | 'centro'
  | 'roque'
  | 'dama-cedo'
  | 'mesma-peca'
  | 'peao-borda'
  | 'rei-centro'
  | 'escudo-quebrado'
  | 'rei-ativo'
  | 'rei-passivo'
  | 'peao-passado'
  | 'torre-atras-passado';

export interface PositionalFinding {
  id: PositionalId;
  /** true = elogio (boa prática), false = alerta. */
  good: boolean;
  what: string;
  why: string;
  principle: string;
  squares?: string[];
}

const CENTER = ['d4', 'e4', 'd5', 'e5'];
const PIECE = { n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei', p: 'peão' } as const;

/** Peões passados de `c` (sem peões adversários na frente nas colunas vizinhas). */
export function passedPawns(b: Board, c: Color): string[] {
  const out: string[] = [];
  for (const [s, p] of b) {
    if (p.t !== 'p' || p.c !== c) continue;
    const f = fileOf(s);
    const r = rankOf(s);
    let blocked = false;
    for (const [t, q] of b) {
      if (q.t !== 'p' || q.c === c) continue;
      if (Math.abs(fileOf(t) - f) > 1) continue;
      if (c === 'w' ? rankOf(t) > r : rankOf(t) < r) blocked = true;
    }
    if (!blocked) out.push(s);
  }
  return out;
}

/**
 * Comentários posicionais sobre o lance `moves[i]` (princípios de abertura, segurança do rei, final).
 * Retorna no máximo alguns achados, os mais relevantes primeiro.
 */
export function positionalFindings(moves: PlyRecord[], i: number): PositionalFinding[] {
  const m = moves[i];
  const c = m.color;
  const out: PositionalFinding[] = [];
  const phase = gamePhase(m.fenBefore);
  const after = parseBoard(m.fenAfter);
  const piece = after.get(m.to);
  const mine = moves.slice(0, i).filter((x) => x.color === c);
  const backRank = c === 'w' ? '1' : '8';
  const isCastle = m.san.startsWith('O-O');

  if (phase === 'abertura') {
    const pt = m.san[0];
    // Desenvolvimento de peça menor saindo da fileira inicial
    if ((pt === 'N' || pt === 'B') && m.from[1] === backRank && !m.captured)
      out.push({
        id: 'desenvolve',
        good: true,
        what: `Você desenvolveu o ${pt === 'N' ? 'cavalo' : 'bispo'}.`,
        why: 'Peças fora da fileira inicial controlam mais casas e ficam prontas para atacar e defender.',
        principle: 'Na abertura, desenvolva cavalos e bispos antes de mexer de novo nas mesmas peças.',
      });
    if (isCastle)
      out.push({
        id: 'roque',
        good: true,
        what: 'Você fez o roque.',
        why: 'O rei fica protegido atrás dos peões e a torre entra no jogo.',
        principle: 'Roque cedo (até o lance ~10) costuma ser a forma mais simples de proteger o rei.',
      });
    // Controle do centro com peão ou peça menor
    if (piece && (piece.t === 'p' || piece.t === 'n' || piece.t === 'b')) {
      const controls = CENTER.filter((s) => s === m.to || attackersOf(after, s, c).includes(m.to));
      if (controls.length && !out.some((x) => x.id === 'roque'))
        out.push({
          id: 'centro',
          good: true,
          what: (() => {
            const occ = controls.filter((x) => x === m.to);
            const ctl = controls.filter((x) => x !== m.to);
            const parts = [occ.length ? `ocupa ${occ[0]}` : '', ctl.length ? `controla ${ctl.join(' e ')}` : ''].filter(Boolean);
            return `O lance ${parts.join(' e ')} — casas centrais.`;
          })(),
          why: 'Quem controla o centro tem mais espaço e as peças se movem com facilidade para os dois lados.',
          principle: 'Ocupe ou controle e4, d4, e5 e d5 com peões e peças menores.',
          squares: controls,
        });
    }
    // Dama cedo
    if (pt === 'Q' && mine.length < 6) {
      const undeveloped = ['b', 'g', 'c', 'f'].filter((f) => {
        const p = after.get(`${f}${backRank}`);
        return p && p.c === c && (p.t === 'n' || p.t === 'b');
      }).length;
      if (undeveloped >= 2)
        out.push({
          id: 'dama-cedo',
          good: false,
          what: 'Você tirou a dama muito cedo.',
          why: 'O adversário pode atacá-la com peças menores e ganhar tempos de desenvolvimento.',
          principle: 'Não tire a dama cedo: desenvolva primeiro cavalos e bispos.',
          squares: [m.to],
        });
    }
    // Mesma peça duas vezes (sem captura nem fuga obrigatória)
    if (!m.captured && !isCastle && pt !== 'K' && pt !== 'Q' && /[NBR]/.test(pt) && mine.some((x) => x.to === m.from)) {
      const stillHome = ['b', 'g', 'c', 'f'].filter((f) => {
        const p = after.get(`${f}${backRank}`);
        return p && p.c === c && (p.t === 'n' || p.t === 'b');
      }).length;
      const wasAttacked = attackersOf(parseBoard(m.fenBefore), m.from, c === 'w' ? 'b' : 'w').length > 0;
      if (stillHome >= 1 && !wasAttacked)
        out.push({
          id: 'mesma-peca',
          good: false,
          what: `Você moveu o mesmo ${PIECE[pt.toLowerCase() as 'n']} de novo.`,
          why: 'Cada lance gasto com a mesma peça é um lance a menos para desenvolver as outras.',
          principle: 'Na abertura, mova cada peça uma vez (a não ser que precise fugir ou capturar).',
          squares: [m.to],
        });
    }
    // Peão da borda sem motivo
    if (piece?.t === 'p' && ['a', 'h'].includes(m.to[0]) && !m.captured)
      out.push({
        id: 'peao-borda',
        good: false,
        what: 'Lance de peão na borda do tabuleiro.',
        why: 'Peões de a e h não ajudam no centro nem no desenvolvimento.',
        principle: 'Na abertura, prefira lances que desenvolvem peças ou disputam o centro.',
      });
  }

  // Segurança do rei
  const fullmove = m.moveNumber;
  const k = kingSquare(after, c);
  const enemyQueen = [...after.values()].some((p) => p.t === 'q' && p.c !== c);
  if (k && enemyQueen && phase !== 'final') {
    const castledAlready = moves.slice(0, i + 1).some((x) => x.color === c && x.san.startsWith('O-O'));
    if (fullmove >= 10 && !castledAlready && ['d', 'e'].includes(k[0]) && k[1] === backRank)
      out.push({
        id: 'rei-centro',
        good: false,
        what: `Seu rei continua no centro (${k}) no lance ${fullmove}.`,
        why: 'Com o centro se abrindo, o rei no meio fica exposto a xeques e ataques pelas colunas d e e.',
        principle: 'Roque cedo: o rei no centro depois do lance 10 costuma virar alvo.',
        squares: [k],
      });
    // Escudo de peões quebrado (rei rocado)
    const kf = fileOf(k);
    if ((kf >= 5 || kf <= 2) && k[1] === backRank) {
      const dir = c === 'w' ? 1 : -1;
      const files = kf >= 5 ? [5, 6, 7] : [0, 1, 2];
      const missing = files.filter((f) => {
        const r1 = Number(backRank) + dir;
        const r2 = r1 + dir;
        const has = (r: number) => {
          const p = after.get(`${'abcdefgh'[f]}${r}`);
          return p?.t === 'p' && p.c === c;
        };
        return !has(r1) && !has(r2);
      });
      const pawnMove = piece?.t === 'p' && files.includes(fileOf(m.to));
      if (missing.length >= 2 && pawnMove)
        out.push({
          id: 'escudo-quebrado',
          good: false,
          what: 'Os peões na frente do seu rei estão enfraquecidos.',
          why: 'Sem o escudo de peões, as peças adversárias chegam ao rei com facilidade.',
          principle: 'Evite mexer nos peões do roque sem necessidade, principalmente com a dama adversária no tabuleiro.',
          squares: [k],
        });
    }
  }

  // Final
  if (phase === 'final' && k) {
    const center = Math.abs(fileOf(k) - 3.5) + Math.abs(rankOf(k) - 4.5);
    if (piece?.t === 'k') {
      const before = parseBoard(m.fenBefore);
      const kb = kingSquare(before, c)!;
      const centerBefore = Math.abs(fileOf(kb) - 3.5) + Math.abs(rankOf(kb) - 4.5);
      if (center < centerBefore)
        out.push({
          id: 'rei-ativo',
          good: true,
          what: 'Você ativou o rei.',
          why: 'No final há pouco perigo de mate, e o rei vira uma peça forte que ataca peões e apoia os seus.',
          principle: 'No final, leve o rei para o centro.',
        });
    } else if (center >= 5 && k[1] === backRank && !after.get(m.to)?.t.match(/[kp]/)) {
      out.push({
        id: 'rei-passivo',
        good: false,
        what: `Seu rei está parado em ${k}, longe da ação.`,
        why: 'No final, cada lance que o rei fica parado é uma peça a menos na luta.',
        principle: 'No final, ative o rei: traga-o para o centro.',
        squares: [k],
      });
    }
    const passed = passedPawns(after, c);
    if (piece?.t === 'p' && passed.includes(m.to))
      out.push({
        id: 'peao-passado',
        good: true,
        what: `O peão de ${m.to} é passado.`,
        why: 'Nenhum peão adversário pode pará-lo: ele ameaça promover e prende peças adversárias na defesa.',
        principle: 'Peões passados devem ser empurrados (com apoio).',
        squares: [m.to],
      });
    if (piece?.t === 'r') {
      const behind = passed.find((s) => s[0] === m.to[0] && (c === 'w' ? rankOf(m.to) < rankOf(s) : rankOf(m.to) > rankOf(s)));
      if (behind)
        out.push({
          id: 'torre-atras-passado',
          good: true,
          what: `A torre ficou atrás do peão passado de ${behind}.`,
          why: 'Atrás do peão, a torre o apoia em todo o caminho até a promoção.',
          principle: 'Regra de Tarrasch: torres atrás dos peões passados (seus ou do adversário).',
          squares: [m.to, behind],
        });
    }
  }
  return out;
}
