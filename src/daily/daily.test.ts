import { describe, expect, it } from 'vitest';
import { dayKey, streak } from './daily';

describe('sequência de dias', () => {
  const today = new Date(2026, 2, 1, 23, 50); // 1º de março, perto da meia-noite
  it('conta dias seguidos, atravessando o mês', () => {
    expect(dayKey(today)).toBe('2026-03-01');
    expect(streak(['2026-02-27', '2026-02-28', '2026-03-01'], today)).toBe(3);
  });
  it('ainda não treinou hoje: a sequência de ontem continua; com um dia pulado, zera', () => {
    expect(streak(['2026-02-27', '2026-02-28'], today)).toBe(2);
    expect(streak(['2026-02-26', '2026-02-27'], today)).toBe(0);
    expect(streak([], today)).toBe(0);
  });
});
