import { Chess, type Square } from 'chess.js';
import type { PlyRecord } from '../lib/game';
import { materialFromFen, PIECE_VALUES, type PieceType } from '../lib/material';
import { sanPt } from '../lib/notation';
import { thePiece, SIDE_PT } from './pieces';

/**
 * Peça perdida sem compensação, com o "porquê" reconstruído a partir da partida.
 * Pega casos que a classificação por chance de vitória não destaca (ex.: perder uma
 * torre numa posição que já estava perdida).
 */
export interface MaterialLoss {
  /** Lado que perdeu a peça. */
  side: 'w' | 'b';
  piece: PieceType;
  square: Square;
  /** Índice (0-based) do lance que capturou. */
  capturePly: number;
  /** Pontos perdidos em termos líquidos (depois de possíveis recapturas). */
  netLoss: number;
  /** Lance que passou a atacar a peça (índice), se identificado. */
  attackedSincePly?: number;
  /** Lances que tiraram bloqueadores (do lado que perdeu) da linha até a peça, em ordem. */
  openings: { ply: number; square: Square; blocker: PieceType }[];
  /** A peça nunca saiu da casa inicial. */
  neverMoved: boolean;
  /** Lances do lado que perdeu envolvidos na sequência (índices). */
  involvedPlies: number[];
}

const FILES = 'abcdefgh';
function between(a: Square, b: Square): Square[] {
  const fx = FILES.indexOf(a[0]);
  const fy = Number(a[1]);
  const tx = FILES.indexOf(b[0]);
  const ty = Number(b[1]);
  const dx = Math.sign(tx - fx);
  const dy = Math.sign(ty - fy);
  const straight = fx === tx || fy === ty;
  const diag = Math.abs(tx - fx) === Math.abs(ty - fy);
  if (!straight && !diag) return [];
  const out: Square[] = [];
  for (let x = fx + dx, y = fy + dy; x !== tx || y !== ty; x += dx, y += dy) out.push(`${FILES[x]}${y}` as Square);
  return out;
}

/** Recaptura permitida: olhamos até 2 meios-lances depois da captura. */
const RECAPTURE_WINDOW = 2;
const MIN_NET_LOSS = 2;

export function findMaterialLosses(startFen: string, moves: PlyRecord[]): MaterialLoss[] {
  const fens = [startFen, ...moves.map((m) => m.fenAfter)];
  const events: MaterialLoss[] = [];

  moves.forEach((m, i) => {
    const cap = m.captured as PieceType | undefined;
    if (!cap || cap === 'p') return;
    const victim = m.color === 'w' ? 'b' : 'w';
    const sign = victim === 'w' ? 1 : -1;
    // Base: antes de começar a sequência de capturas (trocas não contam como perda)
    let b = i;
    while (b > 0 && moves[b - 1].captured) b--;
    const before = materialFromFen(moves[b].fenBefore).diff * sign;
    const endIdx = Math.min(i + RECAPTURE_WINDOW, moves.length - 1);
    const after = materialFromFen(moves[endIdx].fenAfter).diff * sign;
    const netLoss = before - after;
    if (netLoss < MIN_NET_LOSS) return;
    // Evita contar a mesma troca duas vezes
    if (events.some((e) => e.side === victim && i - e.capturePly <= RECAPTURE_WINDOW)) return;

    const sq = m.to;
    // Lance em que a peça chegou à casa (0 = já estava lá desde o início)
    let arrival = 0;
    for (let j = i - 1; j >= 0; j--)
      if (moves[j].to === sq && moves[j].color === victim) {
        arrival = j + 1;
        break;
      }
    // Desde quando a peça estava atacada (na mesma casa)?
    let attackedSincePly: number | undefined;
    for (let j = i; j >= Math.max(1, arrival); j--) {
      // fens[j] = posição depois de moves[j-1]; a peça precisa estar lá e atacada
      const pos = new Chess(fens[j]);
      const p = pos.get(sq);
      if (!p || p.color !== victim || p.type !== cap || !pos.isAttacked(sq, m.color)) break;
      attackedSincePly = j - 1;
    }

    // A linha até a peça foi aberta tirando bloqueadores do lado que perdeu?
    // Voltamos até a última posição em que a linha tinha 2+ bloqueadores e listamos cada saída depois disso.
    const ray = between(m.from, sq);
    const blockersAt = (f: string) => {
      const c = new Chess(f);
      return ray.filter((s) => c.get(s)?.color === victim);
    };
    const counts = fens.slice(0, i + 1).map((f) => blockersAt(f).length);
    let k = i;
    while (k > arrival && counts[k - 1] <= 1) k--;
    const openings: MaterialLoss['openings'] = [];
    if (ray.length)
      for (let p = Math.max(k, arrival, 1); p <= i; p++) {
        const b = new Chess(fens[p - 1]);
        const a = new Chess(fens[p]);
        for (const s of ray) {
          const pb = b.get(s);
          const pa = a.get(s);
          if (pb && pb.color === victim && (!pa || pa.color !== victim))
            openings.push({ ply: p - 1, square: s, blocker: pb.type as PieceType });
        }
      }

    // A peça nunca se moveu? (mesma casa desde o início e nenhum lance saiu dela)
    const startPiece = new Chess(startFen).get(sq);
    const neverMoved =
      !!startPiece && startPiece.color === victim && startPiece.type === cap && !moves.slice(0, i).some((x) => x.from === sq || (x.to === sq && x !== m));

    // Lances do lado que perdeu desde o início da sequência
    const from = openings[0]?.ply ?? attackedSincePly ?? i - 1;
    // Se quem abriu a linha foi o adversário, o lance anterior (do lado que perdeu) é o que permitiu
    const startPly = moves[from]?.color === victim ? from : from - 1;
    const involvedPlies: number[] = [];
    for (let j = Math.max(0, startPly, arrival - 1); j < i; j++) if (moves[j].color === victim) involvedPlies.push(j);

    events.push({
      side: victim,
      piece: cap,
      square: sq,
      capturePly: i,
      netLoss,
      attackedSincePly,
      openings,
      neverMoved,
      involvedPlies,
    });
  });
  return events;
}

const label = (m: PlyRecord) => `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${sanPt(m.san)}`;

/** Texto explicativo da perda (o que aconteceu, por quê, princípio). */
export function describeMaterialLoss(e: MaterialLoss, moves: PlyRecord[]): { title: string; steps: string[]; principle: string } {
  const piece = `${thePiece(e.piece)} de ${e.square}`;
  const title = `As ${SIDE_PT[e.side]} perderam ${piece} em ${label(moves[e.capturePly])}`;
  const steps: string[] = [];
  if (e.neverMoved) steps.push(`${piece[0].toUpperCase()}${piece.slice(1)} nunca tinha saído da casa inicial.`);
  for (const o of e.openings) {
    const opener = moves[o.ply];
    const blocker = `${thePiece(o.blocker)} de ${o.square}`;
    steps.push(
      opener.color === e.side
        ? `${label(opener)} tirou ${blocker}, que bloqueava o caminho até ${e.square}.`
        : `${label(opener)} capturou ${blocker}, que bloqueava o caminho até ${e.square}.`,
    );
  }
  const fem = e.piece === 'r' || e.piece === 'q';
  const putThere = e.attackedSincePly !== undefined ? moves[e.attackedSincePly] : undefined;
  if (putThere && putThere.color === e.side && putThere.to === e.square) {
    steps.push(`${label(putThere)} levou ${thePiece(e.piece)} para uma casa atacada, sem defesa suficiente.`);
  } else if (e.attackedSincePly !== undefined && e.attackedSincePly < e.capturePly - 1) {
    steps.push(`Desde ${label(moves[e.attackedSincePly])} ${thePiece(e.piece)} estava atacad${fem ? 'a' : 'o'} e não foi salv${fem ? 'a' : 'o'}.`);
  }
  if (e.involvedPlies.length)
    steps.push(`Lances das ${SIDE_PT[e.side]} na sequência: ${e.involvedPlies.map((j) => label(moves[j])).join(', ')}.`);
  steps.push(`Saldo: ${e.netLoss} ponto${e.netLoss > 1 ? 's' : ''} de material a menos (${thePiece(e.piece)} vale ${PIECE_VALUES[e.piece]}).`);
  const principle = e.neverMoved
    ? 'Peças paradas na casa inicial viram alvo. Ative suas torres (rocar e conectar) e fique atento às diagonais e colunas que se abrem quando peões são trocados.'
    : 'A cada lance do adversário, pergunte: "o que ele está atacando agora?" Peças atacadas precisam ser defendidas ou movidas.';
  return { title, steps, principle };
}
