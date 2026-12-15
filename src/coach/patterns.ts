import type { PlyRecord } from '../lib/game';
import type { MoveReview } from './review';
import { explainMistake } from './explainMistake';
import { THEME_LESSONS, type MistakeTheme } from './themes';
import { isMistake, RULES_VERSION } from './classify';

export interface MistakeMark {
  ply: number;
  cls: 'imprecisao' | 'erro' | 'chance-perdida' | 'capivarada';
  theme: MistakeTheme;
}

const WEIGHT = { imprecisao: 1, erro: 2, 'chance-perdida': 2, capivarada: 3 } as const;

/** Imprecisões, erros e capivaradas do jogador numa partida, com o tema de cada um. */
export function gameMistakes(moves: PlyRecord[], reviews: (MoveReview | null)[], player: 'w' | 'b'): MistakeMark[] {
  const out: MistakeMark[] = [];
  reviews.forEach((r, i) => {
    if (!r || r.move.color !== player) return;
    if (!isMistake(r.cls)) return;
    out.push({ ply: i, cls: r.cls as MistakeMark['cls'], theme: explainMistake(r, moves).theme });
  });
  return out;
}

export interface ThemeCount {
  theme: MistakeTheme;
  label: string;
  /** Quantidade de erros com o tema. */
  count: number;
  /** Peso (capivarada 3, erro 2, imprecisão 1) — usado no ranking. */
  weight: number;
  /** Fração do peso total (0–1). */
  share: number;
  /** Em quantas partidas o tema apareceu. */
  games: number;
}

export interface PatternReport {
  gamesAnalyzed: number;
  totalMistakes: number;
  ranking: ThemeCount[];
  top: ThemeCount | null;
  /** Frequência do tema principal por partida: recentes × anteriores (null se não houver dados). */
  trend: { recent: number; before: number } | null;
}

/**
 * Encontra os erros mais repetidos nas últimas `window` partidas analisadas, pela data em que começaram.
 * Só entram análises feitas com a régua atual: réguas diferentes não são comparáveis.
 * O ranking usa o peso dos erros para que capivaradas contem mais que imprecisões.
 */
export function findPatterns(games: { mistakes?: MistakeMark[]; rules?: number; createdAt: number }[], window = 10): PatternReport {
  const analyzed = games
    .filter((g) => g.mistakes !== undefined && g.rules === RULES_VERSION)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, window);
  const map = new Map<MistakeTheme, ThemeCount>();
  let totalWeight = 0;
  let total = 0;
  for (const g of analyzed) {
    const seen = new Set<MistakeTheme>();
    for (const m of g.mistakes!) {
      const tc = map.get(m.theme) ?? { theme: m.theme, label: THEME_LESSONS[m.theme].label, count: 0, weight: 0, share: 0, games: 0 };
      tc.count++;
      tc.weight += WEIGHT[m.cls];
      if (!seen.has(m.theme)) {
        tc.games++;
        seen.add(m.theme);
      }
      map.set(m.theme, tc);
      totalWeight += WEIGHT[m.cls];
      total++;
    }
  }
  const ranking = [...map.values()]
    .map((t) => ({ ...t, share: totalWeight ? t.weight / totalWeight : 0 }))
    .sort((a, b) => b.weight - a.weight || b.count - a.count);
  const top = ranking[0] ?? null;

  let trend: PatternReport['trend'] = null;
  if (top && analyzed.length >= 4) {
    const half = Math.floor(analyzed.length / 2);
    const rate = (gs: typeof analyzed) => gs.reduce((s, g) => s + g.mistakes!.filter((m) => m.theme === top.theme).length, 0) / gs.length;
    trend = { recent: rate(analyzed.slice(0, half)), before: rate(analyzed.slice(half)) };
  }
  return { gamesAnalyzed: analyzed.length, totalMistakes: total, ranking, top, trend };
}

/** Resumo de uma partida: "2 peças sem defesa, 1 garfo sofrido". */
export function summarizeGame(marks: MistakeMark[]): { theme: MistakeTheme; label: string; count: number }[] {
  const map = new Map<MistakeTheme, { count: number; weight: number }>();
  for (const m of marks) {
    const v = map.get(m.theme) ?? { count: 0, weight: 0 };
    map.set(m.theme, { count: v.count + 1, weight: v.weight + WEIGHT[m.cls] });
  }
  // Mais frequente primeiro; no empate, o mais grave
  return [...map.entries()]
    .sort((a, b) => b[1].count - a[1].count || b[1].weight - a[1].weight)
    .map(([theme, v]) => ({ theme, label: THEME_LESSONS[theme].label, count: v.count }));
}

/** Com poucas partidas, ainda não dá para falar em "padrão". */
export const MIN_GAMES_FOR_PATTERN = 3;
