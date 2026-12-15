// Mede a força dos níveis do computador fazendo-os jogar entre si e contra o Stockfish com UCI_Elo limitado.
// Uso: node scripts/calibrate-bot.mjs [partidas por confronto]
// O resultado é um rating na escala do motor (âncora: UCI_Elo 1320), não um rating humano.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { Chess } from 'chess.js';
import { BOT_LEVELS, chooseBotMove } from '../src/engine/bot.ts';

const GAMES = Number(process.argv[2] ?? 40);
const dir = join('node_modules', 'stockfish', 'src');
const bin = resolve(dir, readdirSync(dir).find((f) => /^stockfish-.*-lite-single-[0-9a-f]+\.js$/.test(f)));
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

class Player {
  constructor(p) {
    this.p = p;
    this.start();
  }
  start() {
    const p = this.p;
    this.buf = '';
    this.proc = spawn(process.execPath, [bin], { stdio: ['pipe', 'pipe', 'ignore'] });
    // O motor às vezes fecha sozinho: sobe outro e refaz a busca pendente
    this.proc.on('exit', () => {
      if (this.closed) return;
      this.start();
      if (this.fen) this.go();
    });
    this.proc.stdin.on('error', () => {});
    this.proc.stdout.on('data', (d) => {
      this.buf += d;
      const m = this.buf.match(/bestmove (\S+).*\n/);
      if (m) {
        this.buf = '';
        this.fen = null;
        this.done?.(m[1]);
      }
    });
    this.say('uci');
    this.say('setoption name Hash value 16');
    if (p.elo) {
      this.say('setoption name UCI_LimitStrength value true');
      this.say(`setoption name UCI_Elo value ${p.elo}`);
    } else this.say(`setoption name Skill Level value ${p.lv.skill}`);
  }
  say(s) {
    this.proc.stdin.write(s + '\n');
  }
  async move(fen) {
    const best = await new Promise((r) => {
      this.done = r;
      this.fen = fen;
      this.go();
    });
    return this.p.elo ? best : chooseBotMove(fen, { fen, depth: 1, lines: [], done: true, bestmove: best }, this.p.lv);
  }
  go() {
    this.say(`position fen ${this.fen}`);
    this.say(`go depth ${this.p.elo ? 10 : this.p.lv.depth}`);
  }
  close() {
    this.closed = true;
    this.proc.kill();
  }
}

const material = (c) => c.board().flat().reduce((s, x) => s + (x ? (x.color === 'w' ? 1 : -1) * VALUE[x.type] : 0), 0);

async function game(white, black) {
  const c = new Chess();
  // Dois lances aleatórios de cada lado para as partidas não se repetirem
  for (let i = 0; i < 4; i++) {
    const ms = c.moves();
    c.move(ms[Math.floor(Math.random() * ms.length)]);
  }
  while (!c.isGameOver() && c.history().length < 240) {
    const u = await (c.turn() === 'w' ? white : black).move(c.fen());
    c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  }
  if (c.isCheckmate()) return c.turn() === 'w' ? 0 : 1;
  if (c.isGameOver()) return 0.5;
  const m = material(c); // longa demais: decide pelo material
  return m > 4 ? 1 : m < -4 ? 0 : 0.5;
}

const L = (n) => ({ id: `N${n}`, lv: BOT_LEVELS[n - 1] });
const E = (elo) => ({ id: `E${elo}`, elo });
const pairs = [];
for (let n = 1; n < 8; n++) pairs.push([L(n), L(n + 1)]);
for (let n = 1; n < 7; n++) pairs.push([L(n), L(n + 2)]);
for (const [n, e] of [[4, 1320], [5, 1320], [6, 1320], [7, 1320], [6, 1600], [7, 1600], [7, 2000], [8, 2400]]) pairs.push([L(n), E(e)]);
pairs.push([E(1320), E(1600)], [E(1600), E(2000)], [E(2000), E(2400)]);

const results = [];
const queue = pairs.slice();
await Promise.all(
  Array.from({ length: Math.max(1, Math.min(6, availableParallelism() - 3)) }, async () => {
    for (let pr; (pr = queue.shift()); ) {
      const [a, b] = [new Player(pr[0]), new Player(pr[1])];
      let s = 0;
      for (let i = 0; i < GAMES; i++) s += i % 2 ? 1 - (await game(b, a)) : await game(a, b);
      a.close();
      b.close();
      results.push([pr[0].id, pr[1].id, s, GAMES]);
      console.log(`${pr[0].id} x ${pr[1].id}: ${s}/${GAMES}`);
    }
  }),
);

// Ajuste de máxima verossimilhança (Bradley-Terry), com meia vitória para cada lado evitando infinitos
const ids = [...new Set(results.flatMap((r) => [r[0], r[1]]))];
const R = Object.fromEntries(ids.map((i) => [i, 1320]));
for (let it = 0; it < 20000; it++)
  for (const [a, b, s, n] of results) {
    const d = (s + 0.5) / (n + 1) - 1 / (1 + 10 ** ((R[b] - R[a]) / 400));
    R[a] += d * 4;
    R[b] -= d * 4;
  }
const shift = 1320 - R.E1320;
for (const id of ids.sort((x, y) => R[x] - R[y])) console.log(id.padEnd(6), Math.round(R[id] + shift));
process.exit(0);
