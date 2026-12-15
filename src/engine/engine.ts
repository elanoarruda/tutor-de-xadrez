import { parseBestMove, parseInfoLine } from './uci';
import type { AnalyzeOptions, EngineLine, PositionAnalysis } from './types';

type Listener = (a: PositionAnalysis) => void;

interface Job {
  fen: string;
  opts: AnalyzeOptions;
  onUpdate: Listener;
  resolve: (a: PositionAnalysis | null) => void;
  lines: Map<number, EngineLine>;
  depth: number;
  cancelled: boolean;
}

/**
 * Cliente UCI para o Stockfish rodando num Web Worker dedicado.
 * Garante uma busca por vez: pedir uma nova análise envia `stop` e só começa
 * a próxima depois do `bestmove` da anterior (o protocolo UCI exige isso).
 */
export class StockfishEngine {
  private worker: Worker;
  private ready: Promise<void>;
  private current: Job | null = null;
  private pending: Job | null = null;
  private multiPvSet = 0;
  private failed = false;
  /** Chamado se o Worker/WASM não carregar. */
  onError: (e: unknown) => void = () => {};

  constructor(url = '/engine/stockfish.js') {
    this.worker = new Worker(url);
    this.ready = new Promise((resolve, reject) => {
      const onMsg = (e: MessageEvent) => {
        if (String(e.data) === 'uciok') {
          this.worker.removeEventListener('message', onMsg);
          resolve();
        }
      };
      this.worker.addEventListener('message', onMsg);
      this.worker.addEventListener('error', (e) => reject(e), { once: true });
    });
    this.ready.catch((e) => {
      this.failed = true;
      this.pending?.resolve(null);
      this.pending = null;
      this.onError(e);
    });
    this.worker.addEventListener('message', (e) => this.onLine(String(e.data)));
    this.send('uci');
    this.ready.then(() => {
      this.send('setoption name Hash value 32');
      this.send('isready');
    });
  }

  private send(cmd: string) {
    this.worker.postMessage(cmd);
  }

  /** Analisa a posição. Promessas de buscas substituídas resolvem com null. */
  analyze(fen: string, opts: AnalyzeOptions, onUpdate: Listener = () => {}): Promise<PositionAnalysis | null> {
    return new Promise((resolve) => {
      if (this.failed) return resolve(null);
      const job: Job = { fen, opts, onUpdate, resolve, lines: new Map(), depth: 0, cancelled: false };
      if (this.pending) {
        this.pending.cancelled = true;
        this.pending.resolve(null);
      }
      this.pending = job;
      if (this.current) {
        this.current.cancelled = true;
        this.send('stop');
      } else {
        void this.startNext();
      }
    });
  }

  /** Interrompe a busca atual (sem iniciar outra). */
  stop() {
    if (this.pending) {
      this.pending.resolve(null);
      this.pending = null;
    }
    if (this.current) {
      this.current.cancelled = true;
      this.send('stop');
    }
  }

  /** Configura uma opção UCI (ex.: "Skill Level"). */
  setOption(name: string, value: string | number) {
    this.send(`setoption name ${name} value ${value}`);
  }

  private async startNext() {
    try {
      await this.ready;
    } catch {
      return;
    }
    if (this.failed || this.current || !this.pending) return;
    const job = this.pending;
    this.pending = null;
    this.current = job;
    if (this.multiPvSet !== job.opts.multiPv) {
      this.send(`setoption name MultiPV value ${job.opts.multiPv}`);
      this.multiPvSet = job.opts.multiPv;
    }
    this.send(`position fen ${job.fen}`);
    this.send(`go depth ${job.opts.depth}`);
  }

  private snapshot(job: Job, done: boolean): PositionAnalysis {
    const lines = [...job.lines.values()].sort((a, b) => a.multipv - b.multipv);
    return { fen: job.fen, depth: job.depth, lines, done };
  }

  private onLine(line: string) {
    const job = this.current;
    if (!job) return;
    if (line.startsWith('info ')) {
      if (job.cancelled) return;
      const info = parseInfoLine(line, job.fen.split(' ')[1] === 'w');
      if (!info) return;
      // Nova profundidade: descarta linhas de profundidades anteriores que não foram atualizadas
      if (info.multipv === 1 && info.depth > job.depth) {
        job.depth = info.depth;
        for (const [k, l] of job.lines) if (l.depth < info.depth - 1) job.lines.delete(k);
      }
      job.lines.set(info.multipv, info);
      // Só notifica quando a profundidade inteira das linhas está completa (multipv = último)
      const expected = job.opts.multiPv;
      if (info.multipv === expected || job.lines.size < expected) job.onUpdate(this.snapshot(job, false));
      return;
    }
    const bm = parseBestMove(line);
    if (bm !== undefined) {
      this.current = null;
      if (job.cancelled) job.resolve(null);
      else {
        const final = { ...this.snapshot(job, true), bestmove: bm };
        job.onUpdate(final);
        job.resolve(final);
      }
      void this.startNext();
    }
  }

  terminate() {
    this.failed = true;
    // Quem espera uma análise recebe null em vez de ficar preso
    this.pending?.resolve(null);
    this.current?.resolve(null);
    this.pending = this.current = null;
    this.worker.terminate();
  }
}

let shared: StockfishEngine | null = null;
/** Para a busca da instância compartilhada, se ela já existir. */
export function stopSharedEngine() {
  shared?.stop();
}
/** Instância única usada pela análise ao vivo. */
export function getEngine(): StockfishEngine {
  if (!shared) shared = new StockfishEngine();
  return shared;
}
