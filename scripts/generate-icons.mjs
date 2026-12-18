import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const iconsDir = resolve(__dirname, '../assets/icons');
mkdirSync(iconsDir, { recursive: true });

// CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function createShieldPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter type None
    for (let x = 0; x < size; x++) {
      const nx = (x - cx) / (size / 2); // -1 .. 1
      const ny = (y - cy) / (size / 2); // -1 .. 1

      // Shield silhouette
      const topY = -0.84 + Math.abs(nx) * 0.12;
      const maxWidth = ny < 0.05 ? 0.78 : Math.max(0, 0.78 * (1 - Math.pow((ny - 0.05) / 0.85, 1.55)));
      const inShield = ny >= topY && ny <= 0.88 && Math.abs(nx) <= maxWidth;

      const borderWidth = Math.max(0.08, 2.2 / size);
      const inInnerShield =
        ny >= topY + borderWidth &&
        ny <= 0.88 - borderWidth &&
        Math.abs(nx) <= Math.max(0, maxWidth - borderWidth);

      let r = 0, g = 0, b = 0, a = 0;

      if (inShield) {
        if (!inInnerShield) {
          // Cyan/violet glowing border
          const t = (ny + 1) / 2;
          r = Math.round(99 * (1 - t) + 56 * t);
          g = Math.round(102 * (1 - t) + 189 * t);
          b = Math.round(241 * (1 - t) + 248 * t);
          a = 255;
        } else {
          // Deep midnight gradient fill
          const t = (ny + 1) / 2;
          r = Math.round(15 + 12 * t);
          g = Math.round(23 + 10 * t);
          b = Math.round(52 + 28 * t);
          a = 255;

          // Crescent moon inside shield
          const dOuter = Math.hypot(nx + 0.05, ny + 0.02);
          const dCut = Math.hypot(nx - 0.16, ny + 0.08);
          if (dOuter <= 0.38 && dCut >= 0.30) {
            r = 224;
            g = 242;
            b = 254;
            a = 255;
          }
        }
      }

      const idx = rowStart + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const size of [16, 32, 48, 128]) {
  writeFileSync(resolve(iconsDir, `icon${size}.png`), createShieldPng(size));
}
console.log('Generated Midnight Guard icons in assets/icons/');
