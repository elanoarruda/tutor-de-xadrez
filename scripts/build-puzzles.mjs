// Seleciona puzzles da base do Lichess (CC0) para iniciantes.
// Uso: curl -sL https://database.lichess.org/lichess_db_puzzle.csv.zst | node scripts/build-puzzles.mjs
// (lê do stdin em fluxo, descompacta zstd e para quando as cotas enchem — não grava a base inteira em disco)
// Saída: src/puzzles/puzzles.json  →  { themes: string[], puzzles: [id, fen, moves, rating, themeIdx[]][] }
import { zstdDecompressSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';

const THEMES = [
  'fork', 'pin', 'skewer', 'discoveredAttack', 'deflection', 'capturingDefender', 'hangingPiece', 'trappedPiece',
  'backRankMate', 'mateIn1', 'mateIn2', 'defensiveMove', 'quietMove', 'endgame', 'attraction', 'doubleCheck', 'exposedKing',
  'advancedPawn', 'opening',
];
const BANDS = [[400, 599], [600, 799], [800, 999], [1000, 1199], [1200, 1400]];
// Puzzles por tema em cada faixa: mais nas fáceis, que são as do público do app
const PER_BAND = [220, 220, 180, 130, 100];
const quota = new Map(THEMES.flatMap((t) => BANDS.map((_, b) => [`${t}:${b}`, 0])));
const total = () => [...quota].reduce((a, [k, n]) => a + Math.min(n, PER_BAND[k.split(':')[1]]), 0);
const target = THEMES.length * PER_BAND.reduce((a, b) => a + b, 0);

// Os puzzles que já estão no app continuam (o histórico do jogador aponta para eles) e contam nas cotas
const kept = JSON.parse(readFileSync('src/puzzles/puzzles.json', 'utf8')).puzzles;
const have = new Set(kept.map((p) => p[0]));
for (const p of kept) {
  const band = BANDS.findIndex(([a, b]) => p[3] >= a && p[3] <= b);
  for (const t of p[4]) quota.set(`${THEMES[t]}:${band}`, quota.get(`${THEMES[t]}:${band}`) + 1);
}
let read = 0;

/**
 * O arquivo do Lichess é uma sequência de blocos zstd independentes, cada um precedido por um
 * "skippable frame" de 4 bytes com o tamanho do bloco. O decodificador do Node para no fim do primeiro
 * bloco, então separamos e descompactamos um a um.
 */
async function* blocks(input) {
  let chunks = [];
  let size = 0;
  let need = 12;
  let header = true;
  for await (const chunk of input) {
    chunks.push(chunk);
    size += chunk.length;
    while (size >= need) {
      const all = Buffer.concat(chunks);
      const part = all.subarray(0, need);
      const rest = all.subarray(need);
      chunks = [rest];
      size = rest.length;
      if (header) {
        if ((part.readUInt32LE(0) & 0xfffffff0) >>> 0 !== 0x184d2a50 || part.readUInt32LE(4) !== 4) throw new Error('Formato inesperado do arquivo');
        need = part.readUInt32LE(8);
      } else {
        yield zstdDecompressSync(part);
        need = 12;
      }
      header = !header;
    }
  }
  if (size) throw new Error('Arquivo incompleto');
}

async function* lines(input) {
  const utf8 = new TextDecoder();
  let tail = '';
  for await (const block of blocks(input)) {
    const parts = (tail + utf8.decode(block, { stream: true })).split('\n');
    tail = parts.pop();
    yield* parts;
  }
  if (tail) yield tail;
}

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
}

/** Devolve true quando todas as cotas estão cheias. */
function take(line) {
  read++;
  if (read === 1 && line.startsWith('PuzzleId')) return;
  const [id, fen, movesStr, ratingStr, rdStr, popStr, playsStr, themesStr] = line.split(',');
  const rating = Number(ratingStr);
  if (have.has(id)) return;
  if (rating < 400 || rating > 1400) return;
  if (Number(rdStr) > 100 || Number(popStr) < 80 || Number(playsStr) < 300) return;
  const moves = movesStr.split(' ');
  if (moves.length > 8) return;
  const band = BANDS.findIndex(([a, b]) => rating >= a && rating <= b);
  const tags = themesStr.split(' ');
  const wanted = tags.filter((t) => THEMES.includes(t) && quota.get(`${t}:${band}`) < PER_BAND[band]);
  if (!wanted.length) return;
  if (!valid(fen, moves)) return;
  for (const t of tags) if (THEMES.includes(t)) quota.set(`${t}:${band}`, quota.get(`${t}:${band}`) + 1);
  kept.push([id, fen, movesStr, rating, tags.filter((t) => THEMES.includes(t)).map((t) => THEMES.indexOf(t))]);
  return total() >= target;
}

for await (const line of lines(process.stdin)) if (take(line)) break;
finish();
process.exit(0);
