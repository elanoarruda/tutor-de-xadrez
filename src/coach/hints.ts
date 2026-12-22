import { Chess } from 'chess.js';
import type { EngineLine } from '../engine/types';
import { tryMove, type PlyRecord } from '../lib/game';
import { formatPv, pvToSan } from '../engine/pv';
import { linePt } from '../lib/notation';
import { parseBoard } from './attacks';
import { deflectionInLine, hangingPieces, moveTactics, type Tactic } from './tactics';
import { gamePhase, positionalFindings, type PositionalFinding } from './positional';
import { ending, moveText, pieceAt, tacticText, themeName } from './describe';
import { materialFromFen } from '../lib/material';
import { quietMoveReason } from './quietMove';
import type { Threat } from './threats';
import { describeScore } from '../engine/describe';
import { scoreToWinPercent } from '../engine/winChance';
import { GIVE_UP, materialRisk } from './advice';

export interface Hint {
  /** Nível 1: pergunta guia (não entrega o lance). */
  question: string;
  /** Nível 2: pista concreta + casas a destacar. */
  clue: string;
  clueSquares: string[];
  /** Nível 3: solução. */
  solution: { uci: string; text: string; why: string; principle: string; line: string; pv: string[] };
}

const PRIORITY: Tactic['theme'][] = [
  'mate',
  'captura-livre',
  'garfo',
  'espeto',
  'descoberto',
  'desvio',
  'sobrecarga',
  'presa',
  'cravada',
  'foge',
  'defende',
  'xeque',
];

const PRINCIPLE: Record<Tactic['theme'], string> = {
  mate: 'Sempre confira primeiro os xeques: às vezes eles levam a mate.',
  'captura-livre': 'Antes de cada lance, procure peças adversárias sem defesa.',
  garfo: 'Procure casas de onde uma peça ataca duas coisas ao mesmo tempo (o cavalo é especialista nisso).',
  espeto: 'Peças valiosas na mesma linha que outras peças são alvo de espetos.',
  descoberto: 'Quando uma peça sua está na frente de uma torre, bispo ou dama, movê-la pode liberar um ataque.',
  cravada: 'Peças cravadas não defendem de verdade: ataque-as de novo.',
  foge: 'A cada lance do adversário, pergunte: "o que ele está atacando agora?"',
  defende: 'A cada lance do adversário, pergunte: "o que ele está atacando agora?"',
  xeque: 'Xeques forçam o adversário a responder — use-os para ganhar tempo.',
  presa: 'Peças sem casas de fuga podem ser presas: ataque-as quando não tiverem para onde ir.',
  sobrecarga: 'Uma peça que defende duas coisas ao mesmo tempo está sobrecarregada: ataque uma delas.',
  desvio: 'Se uma peça adversária é o único defensor de outra, um xeque ou ataque pode desviá-la.',
};

/** Explica por que um lance recomendado deixa uma peça para ser capturada (null se não deixa). */
function explainOffer(fen: string, best: EngineLine, fenAfter: string | undefined, gain: number, line: string): string | null {
  const { net, square } = materialRisk(fen, best.pv[0]);
  const piece = fenAfter && square ? parseBoard(fenAfter).get(square) : undefined;
  if (net > -GIVE_UP || !piece || !square) return null;
  const white = scoreToWinPercent(best.score);
  const win = fen.split(' ')[1] === 'w' ? white : 100 - white;
  const what = `⚠️ O adversário pode capturar ${pieceAt(piece.t, square)}`;
  if (win < 35) return `${what}: aqui não dá para salvar tudo, e este é o lance que menos piora a sua situação.`;
  if (gain >= 0) return `${what}, mas não sai ganhando com isso. Continuação esperada: ${line}.`;
  return `${what}. É de propósito: você dá material em troca de uma posição ${win >= 60 ? 'melhor' : 'equilibrada'}. Continuação esperada: ${line}.`;
}

/**
 * Monta as 3 dicas para a posição, a partir da melhor linha do motor e dos detectores.
 * `history`: lances até a posição (para princípios de abertura).
 */
export function buildHint(fen: string, best: EngineLine, history: PlyRecord[] = [], threat: Threat | null = null): Hint {
  const side = fen.split(' ')[1] as 'w' | 'b';
  const uci = best.pv[0];
  const chess = new Chess(fen);
  const rec = tryMove(fen, uci);
  const afterChess = rec ? new Chess(rec.fenAfter) : chess;
  const mateFor = best.score.type === 'mate' && (best.score.value > 0) === (side === 'w') ? Math.abs(best.score.value) : 0;
  const tactics = moveTactics(fen, uci, { givesMate: afterChess.isCheckmate(), givesCheck: afterChess.inCheck() });
  const defl = deflectionInLine(fen, best.pv);
  if (defl)
    tactics.push({ theme: 'desvio', by: uci.slice(2, 4), targets: [defl.target], behind: defl.defender, pieceType: parseBoard(fen).get(uci.slice(0, 2))!.t });
  const main = PRIORITY.map((th) => tactics.find((t) => t.theme === th)).find(Boolean);
  const board = parseBoard(fen);
  const threatened = hangingPieces(board, side);
  const phase = gamePhase(fen);
  const positional: PositionalFinding[] = rec ? positionalFindings([...history, rec], history.length).filter((f) => f.good) : [];

  // Ganho de material ao longo da linha (para explicar)
  const sign = side === 'w' ? 1 : -1;
  const sans = pvToSan(fen, best.pv, 6);
  let gain = 0;
  try {
    const c2 = new Chess(fen);
    for (const u of best.pv.slice(0, 6)) c2.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    gain = (materialFromFen(c2.fen()).diff - materialFromFen(fen).diff) * sign;
  } catch {
    /* linha curta */
  }
  const line = linePt(formatPv(fen, sans));
  const from = uci.slice(0, 2);
  const mover = board.get(from)!;

  // A ameaça do adversário manda quando o melhor lance não é uma tática nossa que ganha algo
  const ownStrong =
    !!mateFor || (main && ['mate', 'captura-livre', 'garfo', 'espeto', 'descoberto', 'cravada', 'desvio', 'sobrecarga', 'presa'].includes(main.theme));
  const defendThreat = !!threat && !ownStrong;

  // Nível 1 — pergunta guia
  let question: string;
  if (defendThreat) question = 'Seu adversário ameaça algo com o último lance? Antes do seu plano, descubra o que ele quer fazer.';
  else if (mateFor) question = 'Existe algum xeque forçado? Procure lances que deixem o rei adversário sem saída.';
  else if (main && (main.theme === 'foge' || main.theme === 'defende'))
    question = 'Seu adversário ameaça algo com o último lance? Existe alguma peça sua sem defesa?';
  else if (main && main.theme === 'captura-livre') question = 'Existe alguma peça adversária sem defesa?';
  else if (main && main.theme !== 'xeque')
    question = 'Há algum xeque, captura ou ameaça disponível? Procure um lance que ataque duas coisas ao mesmo tempo.';
  else if (threatened.length) question = 'Seu adversário ameaça algo com o último lance? Existe alguma peça sua sem defesa?';
  else if (main?.theme === 'xeque') question = 'Há algum xeque útil disponível?';
  else if (phase === 'abertura') question = 'Qual peça você ainda não desenvolveu? Seu rei já está seguro?';
  else if (phase === 'final') question = 'Seu rei pode ficar mais ativo? Algum peão pode avançar?';
  else question = 'Qual é a sua pior peça? Como melhorá-la?';

  // Nível 2 — pista concreta
  let clue: string;
  let clueSquares = [from];
  if (defendThreat && threat) {
    clue = `${threat.text} Encontre uma defesa: a peça que deve se mover é ${pieceAt(mover.t, from)}.`;
    clueSquares = [from, ...threat.squares.slice(1)];
  } else if (mateFor) clue = `Há um mate em ${mateFor}. Comece com ${pieceAt(mover.t, from)}.`;
  else if (main) {
    clue = `Procure ${themeName(main)}. A peça que deve se mover é ${pieceAt(mover.t, from)}.`;
    if (main.theme === 'foge' || main.theme === 'defende') clueSquares = [from, ...main.targets];
  } else if (positional[0]) {
    const p = positional[0];
    clue =
      p.id === 'roque'
        ? 'Pense em proteger o rei: o roque está disponível.'
        : p.id === 'desenvolve'
          ? `Desenvolva uma peça: ${pieceAt(mover.t, from)} ainda pode ir para uma casa melhor.`
          : p.id === 'rei-ativo'
            ? 'No final, o rei é uma peça de ataque: aproxime-o do centro.'
            : p.id === 'peao-passado'
              ? 'Você tem um peão passado: empurre-o com apoio.'
              : `Mova ${pieceAt(mover.t, from)}. ${p.why}`;
  } else clue = `Mova ${pieceAt(mover.t, from)}: pode ficar mais ativ${ending([mover.t])}.`;

  // Nível 3 — solução
  const quiet = mateFor || main ? null : quietMoveReason(fen, best.pv);
  const text = `Melhor lance: ${moveText(fen, uci)}.`;
  let why: string;
  let principle: string;
  if (mateFor) {
    why = mateFor === 1 ? 'É xeque-mate imediato.' : `Leva a mate em ${mateFor}: ${line}.`;
    principle = PRINCIPLE.mate;
  } else if (main && rec) {
    why = tacticText(main, rec.fenAfter) + (gain >= 2 ? ` Na sequência ${line}, você ganha ${gain} pontos de material.` : '');
    principle = PRINCIPLE[main.theme];
  } else if (quiet && ['prepara', 'ameaca', 'troca'].includes(quiet.kind)) {
    why = quiet.why;
    principle = quiet.principle;
  } else if (positional[0]) {
    why = `${positional[0].what.replace(/^Você /, 'Este lance ').replace('desenvolveu', 'desenvolve').replace('fez', 'faz')} ${positional[0].why}`;
    principle = positional[0].principle;
  } else if (gain >= 2) {
    why = `Na sequência ${line}, você ganha ${gain} pontos de material.`;
    principle = PRINCIPLE['captura-livre'];
  } else {
    if (quiet) {
      why = quiet.why;
      principle = quiet.principle;
    } else {
      why = `A ideia aparece na continuação provável: ${line}. ${describeScore(best.score)}.`;
      principle =
        phase === 'final' ? 'No final: rei ativo, peões passados e torres atrás deles.' : 'Melhore a pior peça e coordene suas peças antes de atacar.';
    }
  }
  const offer = mateFor ? null : explainOffer(fen, best, rec?.fenAfter, gain, line);
  if (offer) why = `${why} ${offer}`;
  if (defendThreat && threat) {
    why = `Defende a ameaça do adversário (${threat.move.split(' (')[0]}). ${why}`;
    principle = 'A cada lance do adversário, pergunte primeiro: "o que ele ameaça agora?"';
  }
  return { question, clue, clueSquares, solution: { uci, text, why, principle, line, pv: best.pv.slice(0, sans.length) } };
}
