/** Converte SAN inglesa para a notação usada no Brasil: K→R, Q→D, R→T, N→C (B continua B). */
const MAP: Record<string, string> = { K: 'R', Q: 'D', R: 'T', N: 'C' };

export function sanPt(san: string): string {
  return san.replace(/[KQRN]/g, (c) => MAP[c]);
}

/** Converte uma linha numerada inteira ("12. Nf3 Nc6") para português. */
export function linePt(line: string): string {
  return line
    .split(' ')
    .map((tok) => (/^\d+\.+$/.test(tok) ? tok : sanPt(tok)))
    .join(' ');
}
