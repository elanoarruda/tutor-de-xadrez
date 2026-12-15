import { Chess } from 'chess.js';
import { applyUci, attacksFrom, fileOf, parseBoard, VALUE, type Board } from './attacks';
import { moveTactics, valuableTargets, type Tactic } from './tactics';
import { NAME, art, moveText, pieceAt, tacticText, themeName } from './describe';
import { materialFromFen } from '../lib/material';

export interface Reason {
  /** prepara/ameaca/troca são mais instrutivos que princípios gerais de abertura. */
  kind: 'prepara' | 'ameaca' | 'troca' | 'coluna' | 'ativa' | 'centro';
  why: string;
  principle: string;
}

const CENTER = ['d4', 'e4', 'd5', 'e5'];
const STRONG: Tactic['theme'][] = ['mate', 'captura-livre', 'garfo', 'espeto', 'descoberto', 'cravada'];

/** Casas que a peça alcança (vazias ou com peça adversária). */
function mobility(b: Board, s: string): number {
  const p = b.get(s);
  if (!p) return 0;
  return attacksFrom(b, s).filter((t) => b.get(t)?.c !== p.c).length;
}

/**
 * Motivos de um bom lance "tranquilo" (sem tática imediata), em ordem de importância:
 * prepara uma tática, cria ameaça, troca favorável, torre em coluna aberta, ativa uma peça, ganha o centro.
 */
export function quietMoveReason(fen: string, pv: string[]): Reason | null {
  const uci = pv[0];
  const before = parseBoard(fen);
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const mover = before.get(from);
  if (!mover) return null;
  const after = applyUci(before, uci);
  const side = mover.c;

  // 1. Prepara uma tática no lance seguinte da linha
  if (pv.length >= 3) {
    try {
      const c = new Chess(fen);
      c.move({ from, to, promotion: uci[4] });
      const replyFen = c.fen();
      const reply = c.move({ from: pv[1].slice(0, 2), to: pv[1].slice(2, 4), promotion: pv[1][4] });
      const nextFen = c.fen();
      c.move({ from: pv[2].slice(0, 2), to: pv[2].slice(2, 4), promotion: pv[2][4] });
      const t = moveTactics(nextFen, pv[2], { givesMate: c.isCheckmate(), givesCheck: c.inCheck() }).find((x) => STRONG.includes(x.theme));
      if (t) {
        const n = Number(replyFen.split(' ')[5]);
        const replyLabel = `${n}${reply.color === 'w' ? '.' : '...'} ${moveText(replyFen, pv[1]).split(' (')[0]}`;
        return {
          kind: 'prepara',
          why: `Prepara ${themeName(t)}: depois de ${replyLabel}, vem ${moveText(nextFen, pv[2])}. ${tacticText(t, c.fen())}`,
          principle: 'Bons lances muitas vezes preparam a tática do lance seguinte: pense dois lances à frente.',
        };
      }
    } catch {
      /* linha curta ou inválida */
    }
  }

  // 2. Cria uma ameaça nova com a peça movida
  const newTargets = valuableTargets(after, to).filter((t) => !(mover.t !== 'p' && attacksFrom(before, from).includes(t)));
  if (newTargets.length && !before.get(to)) {
    const names = newTargets.map((s) => (after.get(s)!.t === 'k' ? 'o rei' : pieceAt(after.get(s)!.t, s))).join(' e ');
    return {
      kind: 'ameaca',
      why: `Cria uma ameaça: ${art(mover.t)} ${NAME[mover.t]} passa a atacar ${names}. O adversário precisa gastar um lance para se defender.`,
      principle: 'Lances que criam ameaças tomam a iniciativa: o adversário reage e você dita o ritmo.',
    };
  }

  // 3. Troca de peças
  const captured = before.get(to);
  if (captured && captured.c !== side) {
    const diff = materialFromFen(fen).diff * (side === 'w' ? 1 : -1);
    const same = VALUE[captured.t] === VALUE[mover.t];
    return {
      kind: 'troca',
      why: `${same ? 'Troca' : 'Captura'} ${pieceAt(captured.t, to)}${same ? ` pel${art(mover.t) === 'a' ? 'a' : 'o'} ${NAME[mover.t]}` : ''}.${
        diff >= 2 ? ' Com vantagem de material, trocar peças deixa a vitória mais simples.' : ' Isso simplifica a posição e tira uma peça ativa do adversário.'
      }`,
      principle: diff >= 2 ? 'Quem está com material a mais deve trocar peças (não peões).' : 'Troque as peças ativas do adversário e mantenha as suas.',
    };
  }

  // 4. Torre em coluna aberta / semiaberta
  if (mover.t === 'r' && from[0] !== to[0]) {
    const f = fileOf(to);
    const pawns = [...after].filter(([s, p]) => p.t === 'p' && fileOf(s) === f);
    const own = pawns.some(([, p]) => p.c === side);
    if (!own)
      return {
        kind: 'coluna',
        why: `Coloca a torre na coluna ${to[0]}, ${pawns.length ? 'semiaberta (sem peões seus)' : 'aberta (sem peões)'}: dali ela pressiona até o fundo do campo adversário.`,
        principle: 'Torres pertencem às colunas abertas.',
      };
  }

  // 5. Ativa uma peça (ganha casas)
  if (mover.t !== 'p' && mover.t !== 'k') {
    const m0 = mobility(before, from);
    const m1 = mobility(after, to);
    if (m1 - m0 >= 3)
      return {
        kind: 'ativa',
        why: `Ativa ${art(mover.t)} ${NAME[mover.t]}: ${art(mover.t) === 'a' ? 'ela' : 'ele'} passa de ${m0} para ${m1} casas disponíveis.`,
        principle: 'Melhore a sua pior peça: peças ativas controlam mais casas e participam do jogo.',
      };
  }

  // 6. Peão ganha espaço no centro
  if (mover.t === 'p') {
    const controls = CENTER.filter((s) => s === to || attacksFrom(after, to).includes(s));
    if (controls.length)
      return {
        kind: 'centro',
        why: `Ganha espaço no centro (${controls.join(', ')}): suas peças ficam com mais casas e as do adversário com menos.`,
        principle: 'Controle o centro com peões: quem tem espaço manobra melhor.',
      };
  }
  return null;
}
