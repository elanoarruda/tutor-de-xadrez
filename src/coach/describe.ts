import { Chess } from 'chess.js';
import { parseBoard, type PType } from './attacks';
import type { Tactic } from './tactics';
import { sanPt } from '../lib/notation';

export const NAME: Record<PType, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
const FEM: Record<PType, boolean> = { p: false, n: false, b: false, r: true, q: true, k: false };
export const art = (t: PType) => (FEM[t] ? 'a' : 'o');
/** "o cavalo de c6" */
export const pieceAt = (t: PType, s: string) => `${art(t)} ${NAME[t]} de ${s}`;
/** Igual a pieceAt, aceitando o tipo como string (ex.: vindo do chess.js). */
export const thePieceAt = (t: string, s: string) => pieceAt(t as PType, s);

/** "do cavalo de c6" / "da torre de a8" */
export const ofPieceAt = (t: PType, s: string) => `d${pieceAt(t, s)}`;
/** Terminação de particípio/adjetivo: "atacad" + "o" | "a" | "os" | "as" (masculino se houver mistura). */
export const ending = (types: PType[]) => (types.length > 0 && types.every((t) => FEM[t]) ? 'a' : 'o') + (types.length > 1 ? 's' : '');

/** SAN em português + descrição por extenso: "Tc6+ (torre para c6, com xeque)". */
export function moveText(fen: string, uci: string): string {
  const c = new Chess(fen);
  let m;
  try {
    m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return uci;
  }
  const san = sanPt(m.san);
  let desc: string;
  if (m.san.startsWith('O-O-O')) desc = 'roque grande';
  else if (m.san.startsWith('O-O')) desc = 'roque pequeno';
  else {
    const who = NAME[m.piece as PType];
    desc = m.captured ? `${who} captura ${art(m.captured as PType)} ${NAME[m.captured as PType]} em ${m.to}` : `${who} para ${m.to}`;
    if (m.promotion) desc += `, promovendo a ${NAME[m.promotion as PType]}`;
  }
  if (c.isCheckmate()) desc += ', xeque-mate';
  else if (c.inCheck()) desc += ', com xeque';
  return `${san} (${desc})`;
}

/** Frase curta descrevendo um tema tático (na posição depois do lance). */
export function tacticText(t: Tactic, fenAfter: string): string {
  const b = parseBoard(fenAfter);
  const at = (s: string) => {
    const p = b.get(s);
    return p ? pieceAt(p.t, s) : s;
  };
  const list = (xs: string[]) =>
    xs
      .map((s) => (b.get(s)?.t === 'k' ? 'o rei' : at(s)))
      .join(' e ');
  const many = t.targets.length > 1;
  const end = ending(t.targets.flatMap((s) => b.get(s)?.t ?? []));
  switch (t.theme) {
    case 'mate':
      return t.variant === 'corredor'
        ? 'É xeque-mate do corredor: o rei está preso na fileira de trás pelos próprios peões.'
        : 'É xeque-mate!';
    case 'presa':
      return `Prende ${list(t.targets)}: ${many ? 'ficam' : 'fica'} atacad${end} e sem nenhuma casa segura para fugir.`;
    case 'sobrecarga': {
      const d = t.behind ? at(t.behind) : 'o defensor';
      return `Explora a peça sobrecarregada: ${d} não consegue defender tudo — se recapturar, ${list(t.targets)} ${many ? 'ficam' : 'fica'} sem defesa.`;
    }
    case 'desvio':
      return `Desvio: o lance obriga ${t.behind ? at(t.behind) : 'o defensor'} a sair, e ${list(t.targets)} fica sem defesa.`;
    case 'garfo':
      return `Garfo de ${NAME[t.pieceType]}: ataca ${list(t.targets)} ao mesmo tempo.`;
    case 'cravada': {
      const behind = b.get(t.behind!);
      return `Cravada: ${at(t.targets[0])} não pode sair sem expor ${behind?.t === 'k' ? 'o rei' : at(t.behind!)}.`;
    }
    case 'espeto':
      return `Espeto: ataca ${b.get(t.targets[0])?.t === 'k' ? 'o rei' : at(t.targets[0])}; quando sair, ${at(t.behind!)} fica expost${ending([b.get(t.behind!)?.t ?? 'p'])} à captura.`;
    case 'descoberto':
      return `Ataque descoberto: ao sair da frente, ${at(t.by)} passa a atacar ${list(t.targets)}.`;
    case 'captura-livre':
      return `Captura uma peça que estava sem defesa (ou mal defendida).`;
    case 'foge':
      return `Tira da linha de fogo a peça que estava atacada em ${t.targets[0]}.`;
    case 'defende':
      return `Defende ${list(t.targets)}, que ${many ? 'estavam' : 'estava'} atacad${end}.`;
    case 'xeque':
      return 'Dá xeque e obriga o adversário a responder.';
  }
}

/** Nome do tema para a dica de nível 2. */
export function themeName(t: Tactic): string {
  switch (t.theme) {
    case 'mate':
      return t.variant === 'corredor' ? 'um mate do corredor' : 'xeque-mate';
    case 'presa':
      return 'uma peça adversária que pode ficar presa';
    case 'sobrecarga':
      return 'uma peça adversária sobrecarregada';
    case 'desvio':
      return 'um desvio de defensor';
    case 'garfo':
      return `um garfo de ${NAME[t.pieceType]}`;
    case 'cravada':
      return `uma cravada com ${art(t.pieceType)} ${NAME[t.pieceType]}`;
    case 'espeto':
      return `um espeto com ${art(t.pieceType)} ${NAME[t.pieceType]}`;
    case 'descoberto':
      return 'um ataque descoberto';
    case 'captura-livre':
      return 'uma peça adversária sem defesa';
    case 'foge':
      return 'uma peça sua que está atacada';
    case 'defende':
      return 'uma peça sua que precisa de defesa';
    case 'xeque':
      return 'um xeque';
  }
}
