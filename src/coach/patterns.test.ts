import { describe, expect, it } from 'vitest';
import { findPatterns, summarizeGame, type MistakeMark } from './patterns';
import { THEME_LESSONS } from './themes';
import { RULES_VERSION } from './classify';

/** Partidas da mais recente para a mais antiga, analisadas com a régua atual. */
const played = (list: { mistakes?: MistakeMark[] }[]) => list.map((g, i) => ({ ...g, rules: RULES_VERSION, createdAt: 1000 - i }));

const m = (theme: MistakeMark['theme'], cls: MistakeMark['cls'] = 'erro'): MistakeMark => ({ ply: 1, cls, theme });

describe('padrões de erro', () => {
  it('ranqueia pelo peso (capivarada conta mais)', () => {
    const r = findPatterns(played([
      { mistakes: [m('pendurada', 'capivarada'), m('garfo', 'imprecisao')] },
      { mistakes: [m('pendurada', 'erro'), m('abertura', 'imprecisao'), m('abertura', 'imprecisao')] },
      { mistakes: [] },
    ]));
    expect(r.gamesAnalyzed).toBe(3);
    expect(r.totalMistakes).toBe(5);
    expect(r.top?.theme).toBe('pendurada');
    expect(r.top?.games).toBe(2);
    expect(r.top?.share).toBeCloseTo(5 / 8);
    expect(r.ranking.map((t) => t.theme)).toEqual(['pendurada', 'abertura', 'garfo']);
  });

  it('ignora partidas sem análise e respeita a janela', () => {
    const r = findPatterns(played([{}, { mistakes: [m('garfo')] }, { mistakes: [m('pendurada')] }]), 1);
    expect(r.gamesAnalyzed).toBe(1);
    expect(r.top?.theme).toBe('garfo');
  });

  it('tendência do tema principal: recentes × anteriores', () => {
    const r = findPatterns(played([
      { mistakes: [m('pendurada')] },
      { mistakes: [] },
      { mistakes: [m('pendurada'), m('pendurada')] },
      { mistakes: [m('pendurada'), m('pendurada')] },
    ]));
    expect(r.trend).toEqual({ recent: 0.5, before: 2 });
  });

  it('sem erros: sem tema principal', () => {
    expect(findPatterns(played([{ mistakes: [] }])).top).toBeNull();
  });

  it('resumo de uma partida', () => {
    expect(summarizeGame([m('garfo'), m('pendurada'), m('pendurada')])).toEqual([
      { theme: 'pendurada', label: 'Peça sem defesa', count: 2 },
      { theme: 'garfo', label: 'Garfo sofrido', count: 1 },
    ]);
  });

  it('no empate do resumo, o erro mais grave vem primeiro', () => {
    expect(summarizeGame([m('material', 'erro'), m('garfo', 'capivarada')])[0].theme).toBe('garfo');
  });

  it('toda lição tem texto e pergunta do checklist', () => {
    for (const l of Object.values(THEME_LESSONS)) {
      expect(l.lesson.length).toBeGreaterThan(30);
      expect(l.checklist).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('réguas e datas', () => {
  it('não mistura análises de réguas diferentes', () => {
    const r = findPatterns([
      { mistakes: [m('garfo')], rules: RULES_VERSION, createdAt: 2 },
      { mistakes: [m('pendurada'), m('pendurada')], createdAt: 1 },
    ]);
    expect(r.gamesAnalyzed).toBe(1);
    expect(r.top?.theme).toBe('garfo');
  });
  it('usa a data da partida, não a ordem recebida', () => {
    const old = { mistakes: [m('pendurada')], rules: RULES_VERSION, createdAt: 1 };
    const recent = { mistakes: [m('garfo')], rules: RULES_VERSION, createdAt: 9 };
    expect(findPatterns([old, recent], 1).top?.theme).toBe('garfo');
  });
});
