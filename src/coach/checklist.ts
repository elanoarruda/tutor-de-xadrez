import { Chess } from 'chess.js';
import type { PlyRecord } from '../lib/game';
import { sanPt } from '../lib/notation';
import { attackersOf, attacksFrom, parseBoard, type PType } from './attacks';
import { backRankWeak, hangingPieces, moveTactics, overloadedPieces, trappedPieces, valuableTargets } from './tactics';
import { gamePhase } from './positional';
import { ending, ofPieceAt, pieceAt, tacticText } from './describe';
import type { Threat } from './threats';

export interface ChecklistItem {
  id: 1 | 2 | 3 | 4 | 5;
  question: string;
  /** Ajuda do tutor (o jogador abre depois de pensar). */
  answer: string[];
}

const QUESTIONS = [
  'O que o último lance do adversário ameaça?',
  'Xeques, capturas e ameaças disponíveis para mim (CCT)',
  'Minhas peças estão todas defendidas?',
  'Qual é a minha pior peça? Como melhorá-la?',
  'Qual é o plano da fase atual?',
] as const;

/** Respostas do tutor para o checklist de pensamento na posição `fen` (vez de quem joga). */
export function buildChecklist(fen: string, lastMove: PlyRecord | null, threat: Threat | null = null, threatChecked = false): ChecklistItem[] {
  const side = fen.split(' ')[1] as 'w' | 'b';
  const b = parseBoard(fen);
  const chess = new Chess(fen);

  // 1. Ameaças do último lance
  const a1: string[] = [];
  if (lastMove && lastMove.color !== side) {
    const ts = moveTactics(lastMove.fenBefore, lastMove.uci).filter((t) => !['foge', 'defende'].includes(t.theme));
    for (const t of ts) a1.push(`${sanPt(lastMove.san)}: ${tacticText(t, lastMove.fenAfter)}`);
    const targets = valuableTargets(b, lastMove.to);
    if (!ts.length && targets.length)
      a1.push(`A peça que acabou de mover ataca ${targets.map((s) => pieceAt(b.get(s)!.t, s)).join(' e ')}.`);
  }
  const hanging = hangingPieces(b, side);
  for (const s of hanging) a1.push(`Atenção: ${pieceAt(b.get(s)!.t, s)} está atacad${['r', 'q'].includes(b.get(s)!.t) ? 'a' : 'o'} e mal defendid${['r', 'q'].includes(b.get(s)!.t) ? 'a' : 'o'}.`);
  if (backRankWeak(b, side))
    a1.push('Seu rei não tem casa de fuga na fileira de trás: cuidado com o mate do corredor (um lance como h3/h6 resolve).');
  if (threat) a1.unshift(`🔎 ${threat.text}`);
  if (chess.inCheck()) a1.unshift('Você está em xeque: primeiro resolva o xeque.');
  if (!a1.length)
    a1.push(
      threatChecked
        ? 'O motor não encontrou nenhuma ameaça séria: se fosse a vez do adversário, ele não ganharia nada importante.'
        : 'Nenhuma ameaça direta encontrada. Mesmo assim, confira as casas perto do seu rei.',
    );

  // 2. CCT
  const moves = chess.moves({ verbose: true });
  const checks = moves.filter((m) => /[+#]/.test(m.san)).map((m) => sanPt(m.san));
  const captures = moves.filter((m) => m.captured).map((m) => sanPt(m.san));
  const threats = moves
    .filter((m) => !m.captured && !/[+#]/.test(m.san))
    .filter((m) => {
      const after = parseBoard(m.after);
      return valuableTargets(after, m.to).some((t) => !valuableTargets(b, m.from).includes(t));
    })
    .map((m) => sanPt(m.san));
  const fmt = (xs: string[]) => (xs.length ? xs.slice(0, 8).join(', ') + (xs.length > 8 ? '…' : '') : 'nenhum');
  const a2 = [`Xeques: ${fmt(checks)}`, `Capturas: ${fmt(captures)}`, `Ameaças: ${fmt(threats)}`];

  // 3. Peças sem defesa
  const undefended: string[] = [];
  for (const [s, p] of b) if (p.c === side && p.t !== 'k' && p.t !== 'p' && attackersOf(b, s, side).length === 0) undefended.push(s);
  const a3 = undefended.length
    ? [`Sem nenhuma defesa: ${undefended.map((s) => pieceAt(b.get(s)!.t, s)).join(', ')}.`]
    : ['Todas as suas peças (fora peões e rei) têm pelo menos uma defesa.'];
  if (hanging.length) a3.push(`Em perigo agora: ${hanging.map((s) => pieceAt(b.get(s)!.t, s)).join(', ')}.`);
  for (const o of overloadedPieces(b, side))
    a3.push(
      `Sobrecarga: ${pieceAt(b.get(o.defender)!.t, o.defender)} é o único defensor ${o.targets.map((s) => ofPieceAt(b.get(s)!.t, s)).join(' e ')}.`,
    );
  for (const s of trappedPieces(b, side)) a3.push(`Presa: ${pieceAt(b.get(s)!.t, s)} está atacad${ending([b.get(s)!.t])} e sem casa segura para fugir.`);

  // 4. Pior peça: menor mobilidade relativa (peças menores e torres)
  let worst: { s: string; t: PType; mob: number } | null = null;
  for (const [s, p] of b) {
    if (p.c !== side || !['n', 'b', 'r', 'q'].includes(p.t)) continue;
    const mob = attacksFrom(b, s).filter((t) => b.get(t)?.c !== side).length;
    const max = { n: 8, b: 13, r: 14, q: 27 }[p.t as 'n'];
    const score = mob / max;
    if (!worst || score < worst.mob) worst = { s, t: p.t, mob: score };
  }
  const a4 = worst
    ? [
        `${pieceAt(worst.t, worst.s)[0].toUpperCase()}${pieceAt(worst.t, worst.s).slice(1)} tem poucas casas (${attacksFrom(b, worst.s).filter((t) => b.get(t)?.c !== side).length}). Procure uma casa mais ativa ou abra caminho para ela.`,
      ]
    : ['Só restam rei e peões: o rei é a sua peça mais importante agora.'];

  // 5. Plano da fase
  const phase = gamePhase(fen);
  const a5 =
    phase === 'abertura'
      ? ['Abertura: desenvolva cavalos e bispos, controle o centro (e4, d4, e5, d5) e faça o roque.', 'Evite mexer a mesma peça duas vezes e tirar a dama cedo.']
      : phase === 'final'
        ? ['Final: ative o rei (traga-o ao centro), crie e empurre peões passados.', 'Torres ficam melhor atrás dos peões passados.']
        : ['Meio-jogo: melhore a pior peça, coloque torres em colunas abertas e procure alvos (peças sem defesa, rei exposto).', 'Antes de atacar, confira a segurança do seu próprio rei.'];

  return [
    { id: 1, question: QUESTIONS[0], answer: a1 },
    { id: 2, question: QUESTIONS[1], answer: a2 },
    { id: 3, question: QUESTIONS[2], answer: a3 },
    { id: 4, question: QUESTIONS[3], answer: a4 },
    { id: 5, question: QUESTIONS[4], answer: a5 },
  ];
}
