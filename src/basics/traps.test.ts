import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { BASIC_LESSONS, chapters } from './lessons';
import { TRAP_LESSONS } from './traps';
import { accepted, tryMove } from './play';

const play = (c: Chess, uci: string) => c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

describe('armadilhas de abertura', () => {
  it('ids únicos (também em relação ao básico) e capítulos em sequência', () => {
    const ids = [...BASIC_LESSONS, ...TRAP_LESSONS].map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(chapters(TRAP_LESSONS).map((c) => c.chapter)).toEqual(['Mates rápidos', 'Ganhar peças', 'Como não cair']);
  });

  for (const l of TRAP_LESSONS)
    it(`${l.title}: as sequências são legais e terminam como dizem`, () => {
      for (const [i, s] of l.steps.entries()) {
        const where = `${l.id} passo ${i + 1}`;
        const c = new Chess(s.fen);
        if (s.kind !== 'texto') expect(c.turn(), where).toBe(l.side ?? 'w');
        if (s.kind === 'lance' && Array.isArray(s.accept)) {
          for (const u of s.accept) expect(() => play(new Chess(s.fen), u), `${where} ${u}`).not.toThrow();
          for (const u of Object.keys(s.wrong ?? {})) {
            const r = tryMove(s.fen, u.slice(0, 2), u.slice(2, 4));
            expect(r, `${where} ${u}`).not.toBeNull();
            expect(accepted(s.accept, r!.move, r!.chess), where).toBe(false);
          }
          // Os lances errados explicados levam mesmo a mate
          for (const u of Object.keys(s.wrong ?? {})) {
            const g = new Chess(s.fen);
            play(g, u);
            const mates = g.moves().some((san) => {
              const h = new Chess(g.fen());
              h.move(san);
              return h.isCheckmate();
            });
            expect(mates, `${where} ${u}`).toBe(true);
          }
        }
        if (s.kind !== 'sequencia') continue;
        for (const [k, m] of s.line.entries()) {
          const at = `${where} lance ${k + 1}`;
          // Alternativas: legais, e a resposta do adversário continua legal depois delas
          for (const alt of m.also ?? []) {
            const a = new Chess(c.fen());
            expect(() => play(a, alt), `${at} ${alt}`).not.toThrow();
            if (m.reply) expect(() => play(a, m.reply!), `${at} ${alt}→${m.reply}`).not.toThrow();
            else if (/mate/i.test(m.say)) expect(a.isCheckmate(), at).toBe(true);
          }
          for (const u of Object.keys(m.wrong ?? {})) {
            expect(u === m.you || m.also?.includes(u), at).toBeFalsy();
            expect(() => play(new Chess(c.fen()), u), `${at} ${u}`).not.toThrow();
          }
          expect(() => play(c, m.you), `${at} ${m.you}`).not.toThrow();
          if (/^Xeque-mate/.test(m.say)) expect(c.isCheckmate(), at).toBe(true);
          if (/^Xeque[!,]/.test(m.say) || /Xeque descoberto/.test(m.say)) expect(c.inCheck(), at).toBe(true);
          if (m.reply) expect(() => play(c, m.reply!), `${at} resposta ${m.reply}`).not.toThrow();
          else expect(k, `${at}: só o último lance pode ficar sem resposta`).toBe(s.line.length - 1);
        }
      }
    });

  it('as armadilhas de material ganham material de verdade', () => {
    const net = (id: string) => {
      const s = TRAP_LESSONS.find((l) => l.id === id)!.steps.find((x) => x.kind === 'sequencia')!;
      if (s.kind !== 'sequencia') throw new Error();
      const c = new Chess(s.fen);
      const val: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
      const count = () => c.board().flat().reduce((t, p) => t + (p ? (p.color === s.fen.split(' ')[1] ? 1 : -1) * val[p.type] : 0), 0);
      const before = count();
      for (const m of s.line) {
        play(c, m.you);
        if (m.reply) play(c, m.reply);
      }
      return count() - before;
    };
    expect(net('arm-russa')).toBeGreaterThanOrEqual(5);
    expect(net('arm-elefante')).toBeGreaterThanOrEqual(2);
    expect(net('arm-garfo')).toBeGreaterThanOrEqual(0);
  });
});
