import { adviceLine } from './advice';
import { Chess, type Square } from 'chess.js';
import type { MoveReview } from './review';
import { materialFromFen, PIECE_VALUES, type PieceType } from '../lib/material';
import { formatPv, pvToSan } from '../engine/pv';
import { formatScore, scoreToWinPercent } from '../engine/winChance';
import { linePt, sanPt } from '../lib/notation';
import { CLASS_INFO } from './classify';
import { SIDE_PT, thePiece, yourPiece } from './pieces';
import { moveLabel } from '../lib/game';
import { backRankWeak, deflectionInLine, moveTactics } from './tactics';
import { attackersOf, parseBoard, VALUE } from './attacks';
import { pieceAt } from './describe';
import { moveText, tacticText } from './describe';
import { positionalFindings } from './positional';
import type { PlyRecord } from '../lib/game';
import type { MistakeTheme } from './themes';
import { gamePhase } from './positional';

/** Quantos meios-lances da linha principal olhamos para medir material. */
const PV_WINDOW = 6;
/** Para iniciantes, poucas alternativas são mais úteis que uma lista longa. */
const MAX_ALTERNATIVES = 3;

export interface MistakeExplanation {
  /** O que aconteceu. */
  what: string;
  /** Por que importa. */
  why: string;
  /** Princípio para levar para outras partidas. */
  principle: string;
  /** Lance do adversário que pune o erro (na posição depois do lance). */
  threat?: { uci: string; san: string };
  /** Melhor lance na posição anterior. */
  better?: { uci: string; san: string; score: string; text: string };
  /** Outras boas alternativas (SAN em PT). */
  alternatives: string[];
  /** Tipo do erro (para encontrar padrões entre partidas). */
  theme: MistakeTheme;
}

interface MaterialWalk {
  /** Material perdido por `mover` ao longo da linha (pontos, ≥ 0 = perda). */
  loss: number;
  /** Peça mais valiosa de `mover` capturada na linha. */
  captured?: { type: PieceType; square: Square; bySan: string; plyIndex: number };
}

/** Percorre a linha medindo quanto material `mover` perde em relação à FEN inicial `baseFen`. */
function walkMaterial(baseFen: string, fen: string, pv: string[], mover: 'w' | 'b'): MaterialWalk {
  const sign = mover === 'w' ? 1 : -1;
  const base = materialFromFen(baseFen).diff * sign;
  const c = new Chess(fen);
  let captured: MaterialWalk['captured'];
  pv.slice(0, PV_WINDOW).forEach((uci, i) => {
    let m;
    try {
      m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    } catch {
      return;
    }
    if (m.captured && m.color !== mover && m.captured !== 'k') {
      const t = m.captured as PieceType;
      if (!captured || PIECE_VALUES[t] > PIECE_VALUES[captured.type])
        captured = { type: t, square: m.to, bySan: m.san, plyIndex: i };
    }
  });
  const end = materialFromFen(c.fen()).diff * sign;
  return { loss: base - end, captured };
}

const pct = (x: number) => `${Math.round(x)}%`;

/** Primeiro tema tático (garfo, cravada, espeto, descoberto) nos lances do adversário da linha. */
function punishingTactic(fen: string, pv: string[], maxPly = 4): string | null {
  let cur = fen;
  // Só conta tática que acontece até o lance que captura a peça perdida
  for (let i = 0; i < Math.min(pv.length, maxPly + 1, 5); i++) {
    const c = new Chess(cur);
    let m;
    try {
      m = c.move({ from: pv[i].slice(0, 2), to: pv[i].slice(2, 4), promotion: pv[i][4] });
    } catch {
      return null;
    }
    if (i % 2 === 0) {
      let t = moveTactics(cur, pv[i], { givesMate: c.isCheckmate(), givesCheck: c.inCheck() }).find((x) =>
        ['garfo', 'cravada', 'espeto', 'descoberto', 'sobrecarga', 'presa'].includes(x.theme),
      );
      if (!t) {
        const d = deflectionInLine(cur, pv.slice(i));
        if (d) t = { theme: 'desvio', by: pv[i].slice(2, 4), targets: [d.target], behind: d.defender, pieceType: d.defenderType };
      }
      if (t) {
        const n = Number(cur.split(' ')[5]);
        const label = `${n}${m.color === 'w' ? '.' : '...'} ${sanPt(m.san)}`;
        return `${label} — ${tacticText(t, c.fen())}`;
      }
    }
    cur = c.fen();
  }
  return null;
}

const memo = new WeakMap<MoveReview, Map<string, { history?: PlyRecord[]; result: MistakeExplanation }>>();

/** Explicação de um lance ruim. Guarda o último resultado: a tela pede a mesma explicação muitas vezes. */
export function explainMistake(r: MoveReview, history?: PlyRecord[], opts: { hideReply?: boolean } = {}): MistakeExplanation {
  const key = `${r.cls}:${!!opts.hideReply}`;
  const hit = memo.get(r)?.get(key);
  if (hit && hit.history === history) return hit.result;
  const result = explain(r, history, opts);
  if (!memo.has(r)) memo.set(r, new Map());
  memo.get(r)!.set(key, { history, result });
  return result;
}

function explain(r: MoveReview, history?: PlyRecord[], opts: { hideReply?: boolean } = {}): MistakeExplanation {
  const mover = r.move.color;
  const opp = mover === 'w' ? 'b' : 'w';
  const played = `${r.move.moveNumber}${mover === 'w' ? '.' : '...'} ${sanPt(r.move.san)}`;
  const info = CLASS_INFO[r.cls];
  const what = `${played} foi ${r.cls === 'capivarada' ? 'uma capivarada' : r.cls === 'chance-perdida' ? 'uma chance perdida' : r.cls === 'erro' ? 'um erro' : r.cls === 'imprecisao' ? 'uma imprecisão' : info.label.toLowerCase()}.`;

  // Melhor lance e alternativas na posição anterior
  const bestLine = r.before?.lines[0];
  // O que recomendamos no lugar: o mesmo critério da seta e da dica
  const advised = adviceLine(r.before);
  const better = advised
    ? {
        uci: advised.pv[0],
        san: sanPt(pvToSan(r.move.fenBefore, advised.pv, 1)[0] ?? ''),
        score: formatScore(advised.score),
        text: moveText(r.move.fenBefore, advised.pv[0]),
      }
    : undefined;
  const moverWin = (w: number) => (mover === 'w' ? w : 100 - w);
  const alternatives =
    r.before?.lines
      .filter((l) => l !== advised && l.pv[0] !== r.move.uci && moverWin(scoreToWinPercent(bestLine!.score)) - moverWin(scoreToWinPercent(l.score)) < 8)
      .map((l) => sanPt(pvToSan(r.move.fenBefore, l.pv, 1)[0] ?? ''))
      .filter(Boolean)
      .slice(0, MAX_ALTERNATIVES) ?? [];

  // Resposta do adversário que pune o lance
  const punish = r.after?.lines[0];
  const threat = punish ? { uci: punish.pv[0], san: sanPt(pvToSan(r.move.fenAfter, punish.pv, 1)[0] ?? '') } : undefined;

  let why: string;
  let theme: MistakeTheme = 'posicional';
  let principle = 'Antes de cada lance, pergunte: "o que o meu adversário pode fazer depois disso?" Confira xeques, capturas e ameaças dele.';

  if (punish?.score.type === 'mate' && (punish.score.value > 0) === (opp === 'w')) {
    const n = Math.abs(punish.score.value);
    const line = linePt(formatPv(r.move.fenAfter, pvToSan(r.move.fenAfter, punish.pv, Math.min(punish.pv.length, 2 * n - 1))));
    why = `Agora as ${SIDE_PT[opp]} têm xeque-mate em ${n}: ${line}.`;
    theme = 'mate-sofrido';
    // Mate do corredor? Último lance da linha: torre/dama na fileira de trás, rei preso lá.
    try {
      const c = new Chess(r.move.fenAfter);
      const plies = punish.pv.slice(0, 2 * n - 1);
      plies.forEach((u, k) => {
        const before = c.fen();
        const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
        if (k === plies.length - 1 && c.isCheckmate() && (m.piece === 'r' || m.piece === 'q') && backRankWeak(parseBoard(before), mover)) {
          theme = 'mate-corredor';
          why += ' É o mate do corredor: o rei ficou preso na fileira de trás pelos próprios peões.';
          principle = 'Dê uma casa de fuga ao rei (por exemplo, h3 ou h6) antes que torres e damas cheguem à sua fileira de trás.';
        }
      });
    } catch {
      /* linha inválida */
    }
    // (o tema pode ter mudado dentro do forEach acima; o TypeScript não enxerga isso)
    if ((theme as MistakeTheme) !== 'mate-corredor')
      principle = 'Segurança do rei vem primeiro: antes de cada lance, confira se o adversário tem xeques que você não consegue bloquear.';
  } else if (bestLine?.score.type === 'mate' && (bestLine.score.value > 0) === (mover === 'w')) {
    const n = Math.abs(bestLine.score.value);
    const line = linePt(formatPv(r.move.fenBefore, pvToSan(r.move.fenBefore, bestLine.pv, Math.min(bestLine.pv.length, 2 * n - 1))));
    why = `Você deixou passar um xeque-mate em ${n}: ${line}.`;
    principle = 'Sempre confira os xeques primeiro: às vezes eles terminam em mate.';
    theme = 'chance-perdida';
  } else if (punish) {
    const walked = walkMaterial(r.move.fenBefore, r.move.fenAfter, punish.pv, mover);
    const bestWalk = bestLine ? walkMaterial(r.move.fenBefore, r.move.fenBefore, bestLine.pv, mover) : { loss: 0 };
    const extra = walked.loss - bestWalk.loss;
    const sans = pvToSan(r.move.fenAfter, punish.pv, PV_WINDOW);
    if (extra >= 1 && walked.captured) {
      const cap = walked.captured;
      const upTo = linePt(formatPv(r.move.fenAfter, sans.slice(0, cap.plyIndex + 1)));
      const afterPos = new Chess(r.move.fenAfter);
      const defendedNow = afterPos.isAttacked(cap.square, mover);
      const firstIsCheck = sans[0]?.includes('+');
      const piece = `${thePiece(cap.type)} de ${cap.square}`;
      let how: string;
      theme = 'material';
      if (firstIsCheck && defendedNow) {
        theme = 'desvio';
        how = `Depois do xeque ${linePt(formatPv(r.move.fenAfter, sans.slice(0, 1)))}, você é obrigado a responder ao xeque e ${piece} fica sem defesa`;
        principle = 'Cuidado com xeques que desviam seus defensores: antes de cada lance, confira quais peças dependem de uma única defesa (especialmente do rei).';
      } else if (!defendedNow) {
        how = `${piece[0].toUpperCase()}${piece.slice(1)} ficou sem defesa`;
        theme = 'pendurada';
        principle = 'Antes de cada lance, confira se alguma peça sua ficou desprotegida.';
      } else {
        // Atacada por peça de menor valor: mesmo defendida, a troca perde material
        const afterBoard = parseBoard(r.move.fenAfter);
        const cheaper = attackersOf(afterBoard, cap.square, opp).filter((a) => VALUE[afterBoard.get(a)!.t] < VALUE[cap.type]);
        if (cheaper.length) {
          const att = afterBoard.get(cheaper[0])!;
          const fem = cap.type === 'r' || cap.type === 'q';
          how = `${piece[0].toUpperCase()}${piece.slice(1)} pode ser capturad${fem ? 'a' : 'o'} ${pieceAt(att.t, cheaper[0]).replace(/^o /, 'pelo ').replace(/^a /, 'pela ')}, que vale menos. Mesmo defendid${fem ? 'a' : 'o'}, a troca é ruim para você`;
          principle = 'Não coloque peças em casas atacadas por peças de menor valor (principalmente peões), mesmo que estejam defendidas.';
          theme = 'pendurada';
        } else {
          how = `O adversário tem uma sequência forçada que ganha ${piece}`;
        }
      }
      const tactic = punishingTactic(r.move.fenAfter, punish.pv, cap.plyIndex);
      const pts = `${extra} ponto${extra > 1 ? 's' : ''}`;
      const balance =
        extra < PIECE_VALUES[cap.type]
          ? `você entrega ${yourPiece(cap.type)} e recebe menos em troca (saldo: −${pts} de material)`
          : `você perde ${yourPiece(cap.type)}${extra > PIECE_VALUES[cap.type] ? ' e mais material' : ''} (${pts} de material)`;
      why = `${how}. Sequência: ${upTo} — ${balance}.`;
      if (tactic) {
        // O desvio já diz que a peça fica sem defesa: não repetimos a frase do "como"
        why = /Desvio/.test(tactic) ? `${tactic} Sequência: ${upTo} — ${balance}.` : `${tactic} ${why}`;
        if (/Garfo/.test(tactic)) {
          principle = 'Antes de cada lance, confira as casas onde o cavalo (ou outra peça) adversário pode atacar duas peças suas ao mesmo tempo.';
          theme = 'garfo';
        } else if (/Cravada/.test(tactic)) {
          principle = 'Evite deixar peças na mesma linha do seu rei ou da sua dama: elas podem ser cravadas.';
          theme = 'cravada';
        } else if (/Espeto/.test(tactic)) {
          principle = 'Peças valiosas alinhadas são alvo de espetos: tire-as da mesma linha.';
          theme = 'espeto';
        } else if (/descoberto/.test(tactic)) {
          principle = 'Cuidado com peças adversárias alinhadas com o seu rei ou dama: um lance pode descobrir o ataque.';
          theme = 'descoberto';
        } else if (/Prende/.test(tactic)) {
          principle = 'Antes de levar uma peça para o campo adversário, confira por onde ela volta.';
          theme = 'peca-presa';
        } else if (/sobrecarregada/.test(tactic)) {
          principle = 'Não deixe uma única peça defendendo duas coisas: reforce a defesa ou tire uma delas de perigo.';
          theme = 'sobrecarga';
        } else if (/Desvio/.test(tactic)) {
          principle = 'Cuidado com peças que dependem de um único defensor: um xeque ou ataque pode desviá-lo.';
          theme = 'desvio';
        }
      }
    } else if (bestWalk.loss <= -2 && walked.loss <= 0 && better) {
      const gain = -bestWalk.loss;
      const t = bestLine ? moveTactics(r.move.fenBefore, bestLine.pv[0]).find((x) => ['captura-livre', 'garfo', 'cravada', 'espeto', 'descoberto'].includes(x.theme)) : undefined;
      const afterBest = bestLine ? new Chess(r.move.fenBefore) : null;
      if (afterBest && bestLine) afterBest.move({ from: bestLine.pv[0].slice(0, 2), to: bestLine.pv[0].slice(2, 4), promotion: bestLine.pv[0][4] });
      why = `Você deixou passar uma chance: ${better.text} ganhava ${gain} ponto${gain > 1 ? 's' : ''} de material.${
        t && afterBest ? ` ${tacticText(t, afterBest.fen())}` : ''
      }`;
      principle = 'A cada lance, procure capturas e xeques: o adversário pode ter deixado algo de graça.';
      theme = 'chance-perdida';
    } else if (extra >= 1) {
      why = `Na sequência ${linePt(formatPv(r.move.fenAfter, sans))}, você perde ${extra} ponto${extra > 1 ? 's' : ''} de material.`;
      theme = 'material';
    } else {
      const bad = history ? positionalFindings(history, r.ply - 1).find((f) => !f.good) : undefined;
      if (bad) {
        why = `${bad.what} ${bad.why}`;
        principle = bad.principle;
        theme = bad.id === 'rei-centro' || bad.id === 'escudo-quebrado' ? 'rei' : bad.id === 'rei-passivo' ? 'final' : 'abertura';
      } else {
        theme = gamePhase(r.move.fenBefore) === 'final' ? 'final' : 'posicional';
        why = `Sua chance de vitória caiu de ${pct(moverWin(r.winBefore))} para ${pct(moverWin(r.winAfter))}. O adversário responde com ${threat?.san ?? '?'} e fica com uma posição bem melhor.`;
        principle = 'Quando não há nada tático, compare planos: desenvolva peças, controle o centro e melhore sua pior peça.';
      }
    }
  } else {
    why = `Sua chance de vitória caiu de ${pct(moverWin(r.winBefore))} para ${pct(moverWin(r.winAfter))}.`;
  }

  // O adversário já ameaçava isso antes do lance? Então o erro foi não ver a ameaça.
  const prior = r.threat;
  if (prior && punish && (punish.pv[0] === prior.uci || (prior.mateIn && theme === 'mate-sofrido')) && theme !== 'chance-perdida') {
    why = `O adversário já ameaçava ${prior.move} antes do seu lance, e ${played} não resolveu isso. ${why}`;
    principle = 'A cada lance do adversário, pergunte primeiro: "o que ele ameaça agora?" (pergunta 1 do checklist).';
    if (theme !== 'mate-sofrido') theme = 'ameaca-ignorada';
  }

  // Classificado como chance perdida pela regra do "erro do adversário não aproveitado": a explicação fala da chance
  if (r.cls === 'chance-perdida' && theme !== 'chance-perdida') {
    theme = 'chance-perdida';
    why = `O adversário tinha acabado de errar, e você não aproveitou: ${better ? `${better.text} mantinha` : 'o melhor lance mantinha'} a vantagem. Sua chance de vitória caiu de ${pct(moverWin(r.winBefore))} para ${pct(moverWin(r.winAfter))}.`;
    principle = 'Quando o adversário erra, pare e procure a punição: xeques, capturas e ameaças primeiro.';
  }

  // Chance perdida fala do lance que VOCÊ deixou de jogar: não revela a resposta do adversário
  if (opts.hideReply && theme !== 'chance-perdida') {
    // Tabuleiro livre, lance ainda sem resposta: não revela o que o adversário deve jogar
    const drop = Math.round(r.loss);
    return {
      what,
      why: `Esse lance deixou o adversário com uma resposta forte (sua chance de vitória caiu ${drop} ponto${drop === 1 ? '' : 's'}). Ligue "Ver melhor lance" ou jogue o lance do adversário para ver a explicação completa.`,
      principle: 'Antes de cada lance, pergunte: "o que o meu adversário pode fazer depois disso?" Confira xeques, capturas e ameaças dele.',
      threat: undefined,
      better,
      alternatives,
      theme,
    };
  }
  return { what, why, principle, threat, better, alternatives, theme };
}

/** Resumo de uma linha para listas (ex.: momentos decisivos). */
export function mistakeHeadline(r: MoveReview): string {
  return `${moveLabel({ ...r.move, san: sanPt(r.move.san) })} — ${CLASS_INFO[r.cls].label}`;
}
