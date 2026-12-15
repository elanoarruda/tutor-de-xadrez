import { applyUci, attackersOf, attacksFrom, between, dirsOf, kingSquare, opp, parseBoard, sq, fileOf, rankOf, VALUE, type Board, type Color, type PType } from './attacks';

export type TacticTheme =
  | 'mate'
  | 'xeque'
  | 'captura-livre'
  | 'garfo'
  | 'cravada'
  | 'espeto'
  | 'descoberto'
  | 'foge'
  | 'defende'
  | 'presa'
  | 'sobrecarga'
  | 'desvio';

export interface Tactic {
  theme: TacticTheme;
  /** Peça que executa o tema. */
  by: string;
  /** Casas-alvo (peças atacadas, peça cravada, etc.). */
  targets: string[];
  /** Para cravada/espeto: a peça de trás. Para sobrecarga/desvio: o defensor. */
  behind?: string;
  pieceType: PType;
  /** Variante do tema (ex.: mate do corredor). */
  variant?: 'corredor';
}

/** Peças de `c` atacadas e sem defesa, ou atacadas por peça de menor valor. */
export function hangingPieces(b: Board, c: Color): string[] {
  const out: string[] = [];
  for (const [s, p] of b) {
    if (p.c !== c || p.t === 'k') continue;
    const att = attackersOf(b, s, opp(c));
    if (!att.length) continue;
    const def = attackersOf(b, s, c);
    const cheapest = Math.min(...att.map((a) => VALUE[b.get(a)!.t]));
    if (!def.length || cheapest < VALUE[p.t]) out.push(s);
  }
  return out;
}

/** Alvos "valiosos" atacados pela peça em `s`: rei, peça de valor maior ou peça sem defesa (não conta peões defendidos). */
export function valuableTargets(b: Board, s: string): string[] {
  const me = b.get(s);
  if (!me) return [];
  return attacksFrom(b, s).filter((t) => {
    const p = b.get(t);
    if (!p || p.c === me.c) return false;
    if (p.t === 'k') return true;
    if (VALUE[p.t] > VALUE[me.t]) return true;
    return p.t !== 'p' && attackersOf(b, t, p.c).length === 0;
  });
}

/** Garfo: a peça em `s` ataca 2+ alvos valiosos ao mesmo tempo. */
export function forkAt(b: Board, s: string): string[] | null {
  const t = valuableTargets(b, s);
  return t.length >= 2 ? t : null;
}

export interface LineTactic {
  slider: string;
  front: string;
  behind: string;
  kind: 'cravada' | 'espeto';
  absolute: boolean;
}

/** Cravadas e espetos feitos pelas peças de longo alcance de `c`. */
export function lineTactics(b: Board, c: Color, onlyFrom?: string): LineTactic[] {
  const out: LineTactic[] = [];
  for (const [s, p] of b) {
    if (p.c !== c || !['b', 'r', 'q'].includes(p.t) || (onlyFrom && s !== onlyFrom)) continue;
    for (const [df, dr] of dirsOf(p.t)) {
      let f = fileOf(s) + df;
      let r = rankOf(s) + dr;
      let front: string | null = null;
      while (f >= 0 && f < 8 && r >= 1 && r <= 8) {
        const t = sq(f, r);
        const q = b.get(t);
        if (q) {
          if (q.c === c) break;
          if (!front) front = t;
          else {
            const fp = b.get(front)!;
            if (VALUE[q.t] > VALUE[fp.t] && fp.t !== 'k' && (q.t === 'k' || VALUE[q.t] > VALUE[p.t] || VALUE[q.t] >= 5)) {
              out.push({ slider: s, front, behind: t, kind: 'cravada', absolute: q.t === 'k' });
            } else if (VALUE[fp.t] > VALUE[q.t] && q.t !== 'p' && (fp.t === 'k' || fp.t === 'q' || VALUE[fp.t] > VALUE[p.t])) {
              out.push({ slider: s, front, behind: t, kind: 'espeto', absolute: fp.t === 'k' });
            }
            break;
          }
        }
        f += df;
        r += dr;
      }
    }
  }
  return out;
}

/**
 * Analisa os temas táticos de um lance (UCI) na posição `fen`.
 * Usado para nomear o melhor lance nas dicas e para explicar a punição de um erro.
 */
export function moveTactics(fen: string, uci: string, opts: { givesMate?: boolean; givesCheck?: boolean } = {}): Tactic[] {
  const before = parseBoard(fen);
  const mover = before.get(uci.slice(0, 2));
  if (!mover) return [];
  const c = mover.c;
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const after = applyUci(before, uci);
  const out: Tactic[] = [];
  const moved = after.get(to)!;
  const enemyKing = kingSquare(after, opp(c));
  const check = enemyKing ? attackersOf(after, enemyKing, c).length > 0 : false;

  if (opts.givesMate) {
    const back = opp(c) === 'w' ? '1' : '8';
    const corridor = !!enemyKing && enemyKing[1] === back && to[1] === back && (moved.t === 'r' || moved.t === 'q');
    out.push({ theme: 'mate', by: to, targets: enemyKing ? [enemyKing] : [], pieceType: moved.t, variant: corridor ? 'corredor' : undefined });
  }

  // Captura de peça sem defesa (ou de valor maior)
  const captured = before.get(to);
  if (captured && captured.c !== c && hangingPieces(before, captured.c).includes(to))
    out.push({ theme: 'captura-livre', by: to, targets: [to], pieceType: moved.t });

  // Sobrecarga: capturamos uma peça cujo único defensor também defende outra peça atacada.
  // Só conta quando a captura sozinha seria troca ou sacrifício (se já ganha material, o tema é outro).
  if (captured && captured.c !== c && VALUE[captured.t] <= VALUE[moved.t]) {
    const ov = overloadedPieces(before, opp(c)).find((o) => o.targets.includes(to));
    if (ov) out.push({ theme: 'sobrecarga', by: to, targets: ov.targets.filter((t) => t !== to), behind: ov.defender, pieceType: moved.t });
  }

  // Peça adversária presa (sem casas de fuga) depois do lance
  const trappedBefore = trappedPieces(before, opp(c));
  const trappedNow = trappedPieces(after, opp(c)).filter((s) => !trappedBefore.includes(s));
  if (trappedNow.length) out.push({ theme: 'presa', by: to, targets: trappedNow, pieceType: moved.t });

  // Garfo pela peça movida
  const fork = forkAt(after, to);
  if (fork) out.push({ theme: 'garfo', by: to, targets: fork, pieceType: moved.t });

  // Cravada / espeto novos feitos pela peça movida
  for (const lt of lineTactics(after, c, to))
    out.push({ theme: lt.kind, by: to, targets: [lt.front], behind: lt.behind, pieceType: moved.t });

  // Ataque descoberto: outra peça passa a atacar um alvo valioso através da casa de saída
  for (const [s, p] of after) {
    if (p.c !== c || s === to || !['b', 'r', 'q'].includes(p.t)) continue;
    for (const t of valuableTargets(after, s)) {
      if (attacksFrom(before, s).includes(t)) continue;
      if (between(s, t).includes(from)) out.push({ theme: 'descoberto', by: s, targets: [t], pieceType: p.t });
    }
  }

  // Salva uma peça que estava pendurada / defende outra
  const hangingBefore = hangingPieces(before, c);
  const hangingAfter = hangingPieces(after, c);
  if (hangingBefore.includes(from) && !hangingAfter.includes(to) && !captured)
    out.push({ theme: 'foge', by: to, targets: [from], pieceType: moved.t });
  const saved = hangingBefore.filter((s) => s !== from && !hangingAfter.includes(s) && after.get(s)?.c === c);
  if (saved.length) out.push({ theme: 'defende', by: to, targets: saved, pieceType: moved.t });

  if ((opts.givesCheck ?? check) && !opts.givesMate && !out.some((x) => x.theme === 'garfo' || x.theme === 'descoberto'))
    out.push({ theme: 'xeque', by: to, targets: enemyKing ? [enemyKing] : [], pieceType: moved.t });
  return out;
}


/** Uma peça de `c` é o único defensor de 2+ peças de `c` atacadas pelo adversário. */
export function overloadedPieces(b: Board, c: Color): { defender: string; targets: string[] }[] {
  const attacked = [...b].filter(([s, p]) => p.c === c && p.t !== 'k' && attackersOf(b, s, opp(c)).length > 0).map(([s]) => s);
  const out: { defender: string; targets: string[] }[] = [];
  for (const [d, p] of b) {
    if (p.c !== c) continue;
    const targets = attacked.filter((t) => t !== d && (() => {
      const defs = attackersOf(b, t, c);
      return defs.length === 1 && defs[0] === d;
    })());
    if (targets.length >= 2) out.push({ defender: d, targets });
  }
  return out;
}

/** A peça em `s` ficaria pendurada se estivesse ali? (atacada e sem defesa, ou atacada por peça menor) */
function unsafeAt(b: Board, s: string): boolean {
  const p = b.get(s)!;
  const att = attackersOf(b, s, opp(p.c));
  if (!att.length) return false;
  const def = attackersOf(b, s, p.c);
  return !def.length || Math.min(...att.map((a) => VALUE[b.get(a)!.t])) < VALUE[p.t];
}

/** Peças (cavalo, bispo, torre, dama) de `c` atacadas e sem nenhuma casa segura para onde fugir. */
export function trappedPieces(b: Board, c: Color): string[] {
  const out: string[] = [];
  for (const [s, p] of b) {
    if (p.c !== c || !['n', 'b', 'r', 'q'].includes(p.t) || !unsafeAt(b, s)) continue;
    const escapes = attacksFrom(b, s).filter((t) => {
      const q = b.get(t);
      if (q && (q.c === c || q.t === 'k')) return false;
      if (q && VALUE[q.t] >= VALUE[p.t]) return true; // troca equilibrada também salva
      const nb: Board = new Map(b);
      nb.delete(s);
      nb.set(t, p);
      return !unsafeAt(nb, t);
    });
    if (!escapes.length) out.push(s);
  }
  return out;
}

/** Rei de `c` na fileira de trás sem casa de fuga para a frente, com torre ou dama adversária no tabuleiro. */
export function backRankWeak(b: Board, c: Color): boolean {
  const k = kingSquare(b, c);
  if (!k) return false;
  const back = c === 'w' ? 1 : 8;
  if (rankOf(k) !== back) return false;
  const heavy = [...b.values()].some((p) => p.c !== c && (p.t === 'r' || p.t === 'q'));
  if (!heavy) return false;
  const front = back + (c === 'w' ? 1 : -1);
  const f = fileOf(k);
  for (let x = f - 1; x <= f + 1; x++) {
    if (x < 0 || x > 7) continue;
    const t = sq(x, front);
    const q = b.get(t);
    if (q?.c === c) continue;
    if (attackersOf(b, t, opp(c)).length === 0) return false; // há casa de fuga
  }
  return true;
}

/**
 * Desvio de defensor numa linha: lance forçante (xeque ou captura) → o adversário responde movendo
 * a peça que defendia uma casa → nosso lance seguinte captura ali.
 */
export function deflectionInLine(fen: string, pv: string[]): { forcing: string; defender: string; defenderType: PType; target: string; targetType: PType } | null {
  if (pv.length < 3) return null;
  const b0 = parseBoard(fen);
  const mover = b0.get(pv[0].slice(0, 2));
  if (!mover) return null;
  const c = mover.c;
  const b1 = applyUci(b0, pv[0]);
  const enemyKing = kingSquare(b1, opp(c));
  const forcing = !!b0.get(pv[0].slice(2, 4)) || (!!enemyKing && attackersOf(b1, enemyKing, c).length > 0);
  if (!forcing) return null;
  const d = pv[1].slice(0, 2);
  const defender = b1.get(d);
  const t = pv[2].slice(2, 4);
  const target = b1.get(t);
  if (!defender || defender.c === c || !target || target.c === c) return null;
  if (pv[1].slice(2, 4) === t) return null; // o defensor foi para a própria casa: não é desvio
  if (!attacksFrom(b1, d).includes(t)) return null;
  const b2 = applyUci(b1, pv[1]);
  if (b2.get(t)?.c !== opp(c) || attackersOf(b2, t, opp(c)).length > 0) return null;
  if (pv[2].slice(0, 2) && !attacksFrom(b2, pv[2].slice(0, 2)).includes(t)) return null;
  return { forcing: pv[0], defender: d, defenderType: defender.t, target: t, targetType: target.t };
}
