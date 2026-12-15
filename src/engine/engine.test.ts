import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StockfishEngine } from './engine';
import { START_FEN } from '../lib/game';

/** Worker falso que registra os comandos e deixa o teste responder como o Stockfish. */
class FakeWorker {
  static last: FakeWorker;
  sent: string[] = [];
  private listeners: ((e: MessageEvent) => void)[] = [];
  constructor() {
    FakeWorker.last = this;
  }
  postMessage(cmd: string) {
    this.sent.push(cmd);
    if (cmd === 'uci') queueMicrotask(() => this.emit('uciok'));
  }
  addEventListener(type: string, fn: (e: MessageEvent) => void) {
    if (type === 'message') this.listeners.push(fn);
  }
  removeEventListener(_t: string, fn: (e: MessageEvent) => void) {
    this.listeners = this.listeners.filter((l) => l !== fn);
  }
  emit(data: string) {
    for (const l of [...this.listeners]) l({ data } as MessageEvent);
  }
  terminate() {}
}

const tick = () => new Promise((r) => setTimeout(r, 0));
const BLACK_FEN = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

describe('StockfishEngine', () => {
  beforeEach(() => vi.stubGlobal('Worker', FakeWorker));
  afterEach(() => vi.unstubAllGlobals());

  it('envia position/go e devolve as linhas do ponto de vista das brancas', async () => {
    const eng = new StockfishEngine();
    const p = eng.analyze(BLACK_FEN, { depth: 12, multiPv: 1 });
    await tick();
    const w = FakeWorker.last;
    expect(w.sent).toContain(`position fen ${BLACK_FEN}`);
    expect(w.sent).toContain('go depth 12');
    w.emit('info depth 12 multipv 1 score cp 40 pv c7c5');
    w.emit('bestmove c7c5');
    const r = await p;
    expect(r?.done).toBe(true);
    expect(r?.lines[0].score).toEqual({ type: 'cp', value: -40 });
    expect(r?.bestmove).toBe('c7c5');
  });

  it('nova análise envia stop e só começa depois do bestmove', async () => {
    const eng = new StockfishEngine();
    const first = eng.analyze(START_FEN, { depth: 18, multiPv: 3 });
    await tick();
    const w = FakeWorker.last;
    const second = eng.analyze(BLACK_FEN, { depth: 18, multiPv: 3 });
    expect(w.sent.at(-1)).toBe('stop');
    expect(w.sent.filter((c) => c.startsWith('go')).length).toBe(1);
    // Info atrasada da busca antiga não pode vazar para a nova
    w.emit('info depth 5 multipv 1 score cp 30 pv e2e4');
    w.emit('bestmove e2e4');
    expect(await first).toBeNull();
    await tick();
    expect(w.sent.filter((c) => c.startsWith('go')).length).toBe(2);
    expect(w.sent).toContain(`position fen ${BLACK_FEN}`);
    w.emit('info depth 18 multipv 1 score cp 10 pv e7e5');
    w.emit('bestmove e7e5');
    const r = await second;
    expect(r?.lines).toHaveLength(1);
    expect(r?.lines[0].pv[0]).toBe('e7e5');
  });

  it('pedidos em sequência rápida: só o último é analisado', async () => {
    const eng = new StockfishEngine();
    const a = eng.analyze(START_FEN, { depth: 18, multiPv: 1 });
    await tick();
    const b = eng.analyze(BLACK_FEN, { depth: 18, multiPv: 1 });
    const c = eng.analyze(START_FEN, { depth: 10, multiPv: 1 });
    FakeWorker.last.emit('bestmove e2e4');
    expect(await a).toBeNull();
    expect(await b).toBeNull();
    await tick();
    expect(FakeWorker.last.sent.at(-1)).toBe('go depth 10');
    FakeWorker.last.emit('info depth 10 multipv 1 score cp 20 pv e2e4');
    FakeWorker.last.emit('bestmove e2e4');
    expect((await c)?.depth).toBe(10);
  });
});
