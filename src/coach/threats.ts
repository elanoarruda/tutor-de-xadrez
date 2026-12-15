import { Chess } from 'chess.js';
import type { PositionAnalysis } from '../engine/types';
import { scoreToWinPercent } from '../engine/winChance';
import { formatPv, pvToSan } from '../engine/pv';
import { linePt } from '../lib/notation';
import { materialFromFen } from '../lib/material';
import { moveTactics, type Tactic } from './tactics';
import { moveText, tacticText, thePieceAt } from './describe';

/**
 * Posição "passando a vez" (lance nulo): o mesmo tabuleiro com o outro lado para jogar.
 * Retorna null se quem joga está em xeque (aí a ameaça é o próprio xeque) ou se a posição ficaria ilegal.
 */
export function nullMoveFen(fen: string): string | null {
  const parts = fen.split(' ');
  if (parts.length < 4) return null;
  try {
    if (new Chess(fen).inCheck()) return null;
  } catch {
    return null;
  }
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  const nf = parts.join(' ');
  try {
    new Chess(nf);
  } catch {
    return null;
  }
  return nf;
}

export interface Threat {
  /** Lance que o adversário quer jogar (UCI, na posição de lance nulo). */
  uci: string;
  /** "Dxf7# (dama captura o peão em f7, xeque-mate)" */
  move: string;
  /** Frase completa em português. */
  text: string;
  /** Queda de chance de vitória de quem está para jogar, se ignorar a ameaça. */
  loss: number;
  mateIn?: number;
  /** Material que o adversário ganha na linha (pontos). */
  gain: number;
  tactic?: Tactic;
  /** Casas envolvidas (para destacar no tabuleiro). */
  squares: string[];
}

/** Abaixo disto, a "ameaça" é só o valor de ganhar um tempo. */
const MIN_LOSS = 8;
const BIG_LOSS = 20;

/**
 * O que o adversário ameaça na posição `fen` (vez de quem vai jogar), comparando a avaliação normal
 * com a avaliação depois de "passar a vez".
 */
export function threatFrom(fen: string, current: PositionAnalysis | null, nullAnalysis: PositionAnalysis | null): Threat | null {
  const nf = nullMoveFen(fen);
  const cur = current?.lines[0];
  const nul = nullAnalysis?.lines[0];
  if (!nf || !cur || !nul || !nul.pv.length) return null;
  const defender = fen.split(' ')[1] as 'w' | 'b';
  // Se quem joga tem mate forçado, a ameaça do adversário não importa: o mate vem primeiro
  if (cur.score.type === 'mate' && (cur.score.value > 0) === (defender === 'w')) return null;
  const mine = (w: number) => (defender === 'w' ? w : 100 - w);
  const loss = Math.max(0, mine(scoreToWinPercent(cur.score)) - mine(scoreToWinPercent(nul.score)));

  const attacker = defender === 'w' ? 'b' : 'w';
  const mateIn = nul.score.type === 'mate' && (nul.score.value > 0) === (attacker === 'w') ? Math.abs(nul.score.value) : undefined;

  // Material que o atacante ganha nos primeiros lances da linha
  const sign = attacker === 'w' ? 1 : -1;
  let gain = 0;
  let firstCapture: { type: string; square: string } | null = null;
  try {
    const c = new Chess(nf);
    const base = materialFromFen(nf).diff * sign;
    for (const u of nul.pv.slice(0, 4)) {
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      if (m.captured && m.color === attacker && !firstCapture) firstCapture = { type: m.captured, square: m.to };
    }
    gain = materialFromFen(c.fen()).diff * sign - base;
  } catch {
    /* linha inválida: ignora o material */
  }

  if (!mateIn && !(loss >= MIN_LOSS && gain >= 1) && loss < BIG_LOSS) return null;

  const uci = nul.pv[0];
  const c = new Chess(nf);
  let afterFen = nf;
  let givesMate = false;
  let givesCheck = false;
  try {
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    afterFen = c.fen();
    givesMate = c.isCheckmate();
    givesCheck = c.inCheck();
  } catch {
    return null;
  }
  const tactic = moveTactics(nf, uci, { givesMate, givesCheck }).find((t) =>
    ['mate', 'garfo', 'cravada', 'espeto', 'descoberto', 'captura-livre'].includes(t.theme),
  );
  const move = moveText(nf, uci);
  let detail: string;
  if (mateIn) {
    const line = linePt(formatPv(nf, pvToSan(nf, nul.pv, Math.min(nul.pv.length, 2 * mateIn - 1))));
    detail = mateIn === 1 ? 'Isso seria xeque-mate!' : `Isso leva a xeque-mate em ${mateIn}: ${line}.`;
  } else if (tactic && tactic.theme !== 'captura-livre') {
    detail = tacticText(tactic, afterFen);
  } else if (firstCapture && gain >= 1) {
    detail = `Assim ganha ${thePieceAt(firstCapture.type, firstCapture.square)}${gain > 1 ? ` (${gain} pontos de material)` : ''}.`;
  } else {
    detail = 'A posição dele melhoraria muito.';
  }
  return {
    uci,
    move,
    text: `O adversário ameaça ${move}. ${detail}`,
    loss,
    mateIn,
    gain,
    tactic,
    squares: [uci.slice(0, 2), uci.slice(2, 4), ...(tactic?.targets ?? [])],
  };
}
