/** Dias em que o treino do dia foi concluído (AAAA-MM-DD, no horário do aparelho). */
export interface DailyPref {
  days: string[];
  /** Dia em que a parte dos erros já foi feita (para retomar direto nos puzzles). */
  errorsDone?: string;
}

/** Nome da sessão: é por ele que sabemos que o treino em andamento é o do dia. */
export const DAILY_LABEL = 'Treino do dia';
export const DAILY_ERRORS = 3;
export const DAILY_PUZZLES = 5;

export function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Dias seguidos até hoje. Se hoje ainda não treinou, a sequência de ontem continua valendo. */
export function streak(days: string[], today = new Date()): number {
  const done = new Set(days);
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  if (!done.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (done.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
