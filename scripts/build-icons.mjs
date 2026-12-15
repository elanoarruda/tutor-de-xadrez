// Gera os ícones do PWA (PNG) sem dependências: um peão branco sobre fundo verde.
// Uso: node scripts/build-icons.mjs  → public/icons/*.png e public/favicon.svg
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [5, 150, 105]; // emerald-600
const FG = [255, 255, 255];

/** Silhueta do peão em coordenadas 0..1 (scale < 1 deixa margem para ícones "maskable"). */
function inPawn(x, y, scale) {
  const u = (x - 0.5) / scale + 0.5;
  const v = (y - 0.52) / scale + 0.5;
  const head = (u - 0.5) ** 2 + (v - 0.27) ** 2 <= 0.105 ** 2;
  const collar = v >= 0.37 && v <= 0.42 && Math.abs(u - 0.5) <= 0.12;
  const body = v >= 0.4 && v <= 0.7 && Math.abs(u - 0.5) <= 0.06 + (v - 0.4) * 0.5;
  const base = v >= 0.68 && v <= 0.8 && Math.abs(u - 0.5) <= 0.25;
  return head || collar || body || base;
}

function roundedBg(x, y, radius) {
  if (radius === 0) return true;
  const cx = Math.min(Math.max(x, radius), 1 - radius);
  const cy = Math.min(Math.max(y, radius), 1 - radius);
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
}

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size, { scale = 0.9, radius = 0.2 } = {}) {
  const SS = 4; // supersampling para bordas suaves
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let bg = 0;
      let fg = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const px = (x + (sx + 0.5) / SS) / size;
          const py = (y + (sy + 0.5) / SS) / size;
          if (roundedBg(px, py, radius)) {
            bg++;
            if (inPawn(px, py, scale)) fg++;
          }
        }
      const n = SS * SS;
      const a = bg / n;
      const f = bg ? fg / bg : 0;
      const o = y * (size * 4 + 1) + 1 + x * 4;
      for (let k = 0; k < 3; k++) raw[o + k] = Math.round(BG[k] * (1 - f) + FG[k] * f);
      raw[o + 3] = Math.round(a * 255);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', png(192));
writeFileSync('public/icons/icon-512.png', png(512));
// Maskable: fundo cheio e peão menor (zona segura de 80%)
writeFileSync('public/icons/icon-maskable-512.png', png(512, { scale: 0.7, radius: 0 }));
writeFileSync('public/icons/apple-touch-icon.png', png(180, { radius: 0 }));
writeFileSync(
  'public/favicon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#059669"/><g fill="#fff"><circle cx="50" cy="29" r="9.5"/><rect x="39" y="37" width="22" height="5" rx="2"/><path d="M44.5 40h11l8 28h-27z"/><rect x="27.5" y="66" width="45" height="11" rx="3"/></g></svg>\n`,
);
console.log('Ícones gerados em public/icons e public/favicon.svg');
