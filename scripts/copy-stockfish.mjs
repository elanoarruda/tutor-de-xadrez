// Copia o Stockfish lite single-thread do pacote npm para public/engine/.
// O .js procura o .wasm com o mesmo nome base, então renomeamos os dois juntos.
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const src = join('node_modules', 'stockfish', 'src');
const dst = join('public', 'engine');
const base = readdirSync(src).find((f) => /^stockfish-.*-lite-single-[0-9a-f]+\.js$/.test(f));
if (!base) throw new Error('Stockfish lite single-thread não encontrado em node_modules/stockfish/src');
mkdirSync(dst, { recursive: true });
copyFileSync(join(src, base), join(dst, 'stockfish.js'));
copyFileSync(join(src, base.replace(/\.js$/, '.wasm')), join(dst, 'stockfish.wasm'));
console.log(`Stockfish copiado: ${base} → public/engine/stockfish.{js,wasm}`);
