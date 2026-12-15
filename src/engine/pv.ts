import { Chess } from 'chess.js';

/** Converte uma linha UCI em SAN a partir da FEN. Para no primeiro lance inválido. */
export function pvToSan(fen: string, pv: string[], max = pv.length): string[] {
  const c = new Chess(fen);
  const out: string[] = [];
  for (const uci of pv.slice(0, max)) {
    try {
      out.push(c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san);
    } catch {
      break;
    }
  }
  return out;
}

/** Formata a linha com numeração: "12. Nf3 Nc6 13. Bb5" / "12... Nc6 13. Bb5". */
export function formatPv(fen: string, sans: string[]): string {
  const parts = fen.split(' ');
  let n = Number(parts[5]);
  let white = parts[1] === 'w';
  const out: string[] = [];
  sans.forEach((s, i) => {
    if (white) out.push(`${n}.`);
    else if (i === 0) out.push(`${n}...`);
    out.push(s);
    if (!white) n++;
    white = !white;
  });
  return out.join(' ');
}

/** Chave de cache: posição sem os contadores de lance (reconhece transposições). */
export function positionKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}
