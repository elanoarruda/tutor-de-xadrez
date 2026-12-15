export const PIECE_PT: Record<string, { name: string; fem: boolean }> = {
  p: { name: 'peão', fem: false },
  n: { name: 'cavalo', fem: false },
  b: { name: 'bispo', fem: false },
  r: { name: 'torre', fem: true },
  q: { name: 'dama', fem: true },
  k: { name: 'rei', fem: false },
};

/** "sua torre", "seu cavalo" */
export function yourPiece(type: string): string {
  const p = PIECE_PT[type];
  return `${p.fem ? 'sua' : 'seu'} ${p.name}`;
}

/** "a torre", "o cavalo" */
export function thePiece(type: string): string {
  const p = PIECE_PT[type];
  return `${p.fem ? 'a' : 'o'} ${p.name}`;
}

export const SIDE_PT = { w: 'brancas', b: 'pretas' } as const;
