/**
 * TypeLens icon generator — zero image dependencies.
 *
 * Renders a rounded-square gradient tile with a white "T" at 4x supersampling
 * and encodes real PNGs with Node's zlib. Output: icons/icon{16,32,48,128}.png
 *
 *   node scripts/make-icons.js
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const OUT = path.resolve(__dirname, '..', 'icons');
const SIZES = [16, 32, 48, 128];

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
const lerp = (a, b, t) => a + (b - a) * t;

function insideRoundRect(x, y, size, radius) {
  const half = size / 2;
  const qx = Math.abs(x - half) - (half - radius);
  const qy = Math.abs(y - half) - (half - radius);
  const ax = Math.max(qx, 0);
  const ay = Math.max(qy, 0);
  return Math.sqrt(ax * ax + ay * ay) - radius <= 0;
}

function inRect(x, y, x0, y0, x1, y1) {
  return x >= x0 && x <= x1 && y >= y0 && y <= y1;
}

/** Colour of a single 4x sub-sample. Returns premultiplied-ish [r,g,b,a]. */
function sample(size, x, y) {
  if (!insideRoundRect(x, y, size, size * 0.235)) return [0, 0, 0, 0];

  const t = (x + y) / (2 * size);
  let r = lerp(79, 6, t); // #4F46E5 indigo
  let g = lerp(70, 182, t); // -> #06B6D4 cyan
  let b = lerp(229, 212, t);

  const cx = size / 2;
  const topBar = inRect(x, y, cx - 0.3 * size, 0.25 * size, cx + 0.3 * size, 0.395 * size);
  const stem = inRect(x, y, cx - 0.085 * size, 0.25 * size, cx + 0.085 * size, 0.72 * size);
  if (topBar || stem) {
    r = 255;
    g = 255;
    b = 255;
  }
  return [r, g, b, 255];
}

function render(size) {
  const ss = 4;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < ss; sy += 1) {
        for (let sx = 0; sx < ss; sx += 1) {
          const px = x + (sx + 0.5) / ss;
          const py = y + (sy + 0.5) / ss;
          const c = sample(size, px, py);
          r += c[0] * c[3];
          g += c[1] * c[3];
          b += c[2] * c[3];
          a += c[3];
        }
      }
      const n = ss * ss;
      const idx = (y * size + x) * 4;
      if (a === 0) {
        buf[idx] = 0;
        buf[idx + 1] = 0;
        buf[idx + 2] = 0;
        buf[idx + 3] = 0;
      } else {
        buf[idx] = Math.round(r / a);
        buf[idx + 1] = Math.round(g / a);
        buf[idx + 2] = Math.round(b / a);
        buf[idx + 3] = Math.round(a / n);
      }
    }
  }
  return buf;
}

/* ------------------------------------------------------------------ main --- */
fs.mkdirSync(OUT, { recursive: true });
for (const size of SIZES) {
  const png = encodePNG(size, size, render(size));
  fs.writeFileSync(path.join(OUT, `icon${size}.png`), png);
  console.log(`✓ icons/icon${size}.png  (${png.length} bytes)`);
}
