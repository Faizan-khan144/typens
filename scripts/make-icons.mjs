/**
 * TypeLens — icon + logo generator, zero image dependencies.
 *
 * Rasterises the brand geometry from `logo.mjs` with 4× supersampling and
 * encodes real PNGs using Node's zlib. Also emits `assets/logo.svg` from the
 * exact same geometry, so the shipped icon and the doc logo never drift.
 *
 *   node scripts/make-icons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { COLORS, markColorAt, markSvg } from './logo.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const ICONS = path.join(root, 'icons');
const ASSETS = path.join(root, 'assets');
const SIZES = [16, 32, 48, 128];
const SS = 4;

/* ------------------------------------------------------------------ PNG --- */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* --------------------------------------------------------------- drawing --- */
const rgbCache = new Map();

function toRgb(hex) {
  if (!rgbCache.has(hex)) {
    const n = Number.parseInt(hex.slice(1), 16);
    rgbCache.set(hex, [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]);
  }
  return rgbCache.get(hex);
}

function render(size) {
  const buf = Buffer.alloc(size * size * 4);
  const samples = SS * SS;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let hits = 0;

      for (let sy = 0; sy < SS; sy += 1) {
        for (let sx = 0; sx < SS; sx += 1) {
          const px = (x + (sx + 0.5) / SS) / size;
          const py = (y + (sy + 0.5) / SS) / size;
          const colour = markColorAt(px, py);
          if (!colour) continue;
          const [cr, cg, cb] = toRgb(colour);
          r += cr;
          g += cg;
          b += cb;
          hits += 1;
        }
      }

      const idx = (y * size + x) * 4;
      if (hits === 0) {
        buf[idx + 3] = 0;
        continue;
      }
      buf[idx] = Math.round(r / hits);
      buf[idx + 1] = Math.round(g / hits);
      buf[idx + 2] = Math.round(b / hits);
      buf[idx + 3] = Math.round((hits / samples) * 255);
    }
  }

  return buf;
}

/* ------------------------------------------------------------------ main --- */
fs.mkdirSync(ICONS, { recursive: true });
fs.mkdirSync(ASSETS, { recursive: true });

for (const size of SIZES) {
  const png = encodePNG(size, size, render(size));
  fs.writeFileSync(path.join(ICONS, `icon${size}.png`), png);
  console.log(`✓ icons/icon${size}.png  (${png.length} bytes)`);
}

const svg = `${markSvg(48, 'TypeLens')}\n`;
fs.writeFileSync(path.join(ASSETS, 'logo.svg'), svg);
console.log(`✓ assets/logo.svg  (${Buffer.byteLength(svg)} bytes)`);

console.log(`\n  tile ${COLORS.tile}   ink ${COLORS.ink}   accent ${COLORS.accent}\n`);
