// Seleciona puzzles da base do Lichess (CC0) para iniciantes.
// Uso: curl -sL https://database.lichess.org/lichess_db_puzzle.csv.zst | node scripts/build-puzzles.mjs
// (lê do stdin em fluxo, descompacta zstd e para quando as cotas enchem — não grava a base inteira em disco)
// Saída: src/puzzles/puzzles.json  →  { themes: string[], puzzles: [id, fen, moves, rating, themeIdx[]][] }
import { createZstdDecompress } from 'node:zlib';
import { createInterface } from 'node:readline';
import { writeFileSync } from 'node:fs';
import { Transform } from 'node:stream';
import { Chess } from 'chess.js';

const THEMES = [
  'fork', 'pin', 'skewer', 'discoveredAttack', 'deflection', 'capturingDefender', 'hangingPiece', 'trappedPiece',
  'backRankMate', 'mateIn1', 'mateIn2', 'defensiveMove', 'quietMove', 'endgame', 'attraction', 'doubleCheck', 'exposedKing',
  'advancedPawn', 'opening',
];
const BANDS = [[400, 599], [600, 799], [800, 999], [1000, 1199], [1200, 1400]];
const PER_BAND = 50;
const quota = new Map(THEMES.flatMap((t) => BANDS.map((_, b) => [`${t}:${b}`, 0])));
const total = () => [...quota.values()].reduce((a, b) => a + Math.min(b, PER_BAND), 0);
const target = THEMES.length * BANDS.length * PER_BAND;

const kept = [];
let read = 0;
const zstd = createZstdDecompress();

/**
 * O arquivo do Lichess começa com um "skippable frame" do zstd (metadados), que o decodificador do Node
 * não aceita. Este filtro descarta frames desse tipo no início do fluxo, usando o tamanho declarado.
 */
function skipSkippableFrames() {
  let pending = Buffer.alloc(0);
  let done = false;
  return new Transform({
    transform(chunk, _enc, cb) {
      if (done) return cb(null, chunk);
      pending = Buffer.concat([pending, chunk]);
      while (pending.length >= 8) {
        const magic = pending.readUInt32LE(0);
        if ((magic & 0xfffffff0) !== 0x184d2a50) {
          done = true;
          const rest = pending;
          pending = Buffer.alloc(0);
          return cb(null, rest);
        }
        const size = pending.readUInt32LE(4);
        if (pending.length < 8 + size) return cb();
        pending = pending.subarray(8 + size);
      }
      cb();
    },
  });
}

const rl = createInterface({ input: process.stdin.pipe(skipSkippableFrames()).pipe(zstd), crlfDelay: Infinity });

function valid(fen, moves) {
  try {
    const c = new Chess(fen);
    for (const u of moves) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    return true;
  } catch {
    return false;
  }
}

function finish() {
  writeFileSync('src/puzzles/puzzles.json', JSON.stringify({ themes: THEMES, puzzles: kept }));
  const byTheme = THEMES.map((t) => `${t}=${kept.filter((p) => p[4].includes(THEMES.indexOf(t))).length}`).join(' ');
  console.log(`Linhas lidas: ${read} · puzzles: ${kept.length} · ${byTheme}`);
  process.exit(0);
}

rl.on('line', (line) => {
  read++;
  if (read === 1 && line.startsWith('PuzzleId')) return;
  const [id, fen, movesStr, ratingStr, rdStr, popStr, playsStr, themesStr] = line.split(',');
  const rating = Number(ratingStr);
  if (rating < 400 || rating > 1400) return;
  if (Number(rdStr) > 100 || Number(popStr) < 80 || Number(playsStr) < 300) return;
  const moves = movesStr.split(' ');
  if (moves.length > 8) return;
  const band = BANDS.findIndex(([a, b]) => rating >= a && rating <= b);
  const tags = themesStr.split(' ');
  const wanted = tags.filter((t) => THEMES.includes(t) && quota.get(`${t}:${band}`) < PER_BAND);
  if (!wanted.length) return;
  if (!valid(fen, moves)) return;
  for (const t of tags) if (THEMES.includes(t)) quota.set(`${t}:${band}`, quota.get(`${t}:${band}`) + 1);
  kept.push([id, fen, movesStr, rating, tags.filter((t) => THEMES.includes(t)).map((t) => THEMES.indexOf(t))]);
  if (total() >= target) {
    rl.close();
    finish();
  }
});
rl.on('close', finish);
zstd.on('error', (e) => {
  console.error('Erro ao descompactar:', e.message);
  finish();
});
