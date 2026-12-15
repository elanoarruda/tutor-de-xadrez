// Converte a base lichess-org/chess-openings (CC0) em um índice por posição (EPD).
// Saída: src/openings/openings.json
//   names:  [eco, nome, pgn][]
//   pos:    { [epd]: índice em names | -1 }  (-1 = posição de passagem de uma linha, sem nome próprio)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from 'chess.js';

const dir = join('data', 'chess-openings');
const out = join('src', 'openings', 'openings.json');
const epd = (fen) => fen.split(' ').slice(0, 4).join(' ');

const names = [];
const pos = {};
let rows = 0;
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const lines = readFileSync(join(dir, `${f}.tsv`), 'utf8').split(/\r?\n/).slice(1);
  for (const line of lines) {
    if (!line.trim()) continue;
    const [eco, name, pgn] = line.split('\t');
    const c = new Chess();
    const sans = pgn.replace(/\d+\.\s*/g, '').trim().split(/\s+/);
    try {
      for (const san of sans) {
        c.move(san);
        const k = epd(c.fen());
        if (!(k in pos)) pos[k] = -1; // posição intermediária da linha
      }
    } catch (e) {
      throw new Error(`Linha inválida em ${f}.tsv: ${line} (${e.message})`);
    }
    const k = epd(c.fen());
    // Várias linhas podem chegar à mesma posição (transposição): fica a primeira (ECO mais baixo)
    if (pos[k] === -1) {
      pos[k] = names.length;
      names.push([eco, name, pgn]);
    }
    rows++;
  }
}
mkdirSync(join('src', 'openings'), { recursive: true });
writeFileSync(out, JSON.stringify({ names, pos }));
const named = names.length;
console.log(`Aberturas: ${rows} linhas → ${named} posições nomeadas, ${Object.keys(pos).length} posições de teoria → ${out}`);
