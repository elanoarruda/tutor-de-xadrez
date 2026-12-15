/** Avaliação sempre do ponto de vista das BRANCAS. */
export type Score = { type: 'cp'; value: number } | { type: 'mate'; value: number };

export interface EngineLine {
  /** 1 = melhor linha. */
  multipv: number;
  depth: number;
  score: Score;
  /** Linha principal em UCI (e2e4, e7e8q...). */
  pv: string[];
}

export interface PositionAnalysis {
  fen: string;
  depth: number;
  /** Linhas ordenadas por multipv. */
  lines: EngineLine[];
  /** true quando a busca chegou à profundidade alvo. */
  done: boolean;
  /** Lance escolhido pelo motor (`bestmove`). Com Skill Level baixo, pode diferir da linha 1. */
  bestmove?: string | null;
}

export interface AnalyzeOptions {
  depth: number;
  multiPv: number;
}
