// Reúne em public/ o texto da GPLv3 e os avisos de licença de tudo o que vai para o app publicado.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const out = [
  'Tutor de Xadrez — licenças de terceiros',
  '',
  'O motor Stockfish.js é distribuído sob a GNU GPL versão 3 (texto completo em /licenca.txt).',
  'Código-fonte: https://github.com/nmrugg/stockfish.js e https://github.com/official-stockfish/Stockfish',
  '',
];
const missing = [];
for (const [path, p] of Object.entries(lock.packages)) {
  if (!path || p.dev || p.devOptional || (p.optional && !existsSync(path))) continue;
  const name = path.split('node_modules/').pop();
  const file = readdirSync(path).find((f) => /^(licen[sc]e|copying)/i.test(f));
  out.push('='.repeat(72), `${name} ${p.version} — ${p.license ?? 'ver texto'}`, '');
  if (name === 'stockfish') out.push(readFileSync(join(path, 'AUTHORS'), 'utf8').trim(), '');
  else if (file) out.push(readFileSync(join(path, file), 'utf8').trim(), '');
  else missing.push(name);
}
writeFileSync('public/licencas-terceiros.txt', out.join('\n') + '\n');
writeFileSync('public/licenca.txt', readFileSync('LICENSE'));
console.log(`Licenças reunidas${missing.length ? ` (sem arquivo de texto: ${missing.join(', ')})` : ''}`);
