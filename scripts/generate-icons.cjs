const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  const table = crc32.table || (crc32.table = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })());

  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function roundRectCoverage(nx, ny, x, y, w, h, r) {
  const qx = Math.abs(nx - (x + w / 2)) - (w / 2 - r);
  const qy = Math.abs(ny - (y + h / 2)) - (h / 2 - r);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  const dist = outside + inside - r;
  return Math.max(0, Math.min(1, 0.5 - dist));
}

function blendPixel(data, index, r, g, b, alpha) {
  if (alpha <= 0) return;
  const inv = 1 - alpha;
  data[index] = Math.round(r * alpha + data[index] * inv);
  data[index + 1] = Math.round(g * alpha + data[index + 1] * inv);
  data[index + 2] = Math.round(b * alpha + data[index + 2] * inv);
  data[index + 3] = Math.max(data[index + 3], Math.round(255 * alpha));
}

function drawShape(data, size, shape, color) {
  const [x, y, w, h, r] = shape;
  const [cr, cg, cb] = color;
  for (let py = 0; py < size; py++) {
    const ny = ((py + 0.5) / size) * 512;
    for (let px = 0; px < size; px++) {
      const nx = ((px + 0.5) / size) * 512;
      const cov = roundRectCoverage(nx, ny, x, y, w, h, r);
      if (cov > 0) {
        blendPixel(data, (py * size + px) * 4, cr, cg, cb, cov);
      }
    }
  }
}

function drawIcon(size) {
  const data = Buffer.alloc(size * size * 4);
  // Background: dark vertical gradient
  for (let py = 0; py < size; py++) {
    const t = py / (size - 1);
    const r = Math.round(21 + (10 - 21) * t);
    const g = Math.round(21 + (10 - 21) * t);
    const b = Math.round(34 + (15 - 34) * t);
    for (let px = 0; px < size; px++) {
      const i = (py * size + px) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }

  const accent = [233, 69, 96];
  const accentLight = [255, 107, 107];

  // Handle
  drawShape(data, size, [150, 236, 212, 40, 20], accent);
  // Outer plates
  drawShape(data, size, [96, 160, 74, 192, 28], accent);
  drawShape(data, size, [342, 160, 74, 192, 28], accent);
  // Inner plates
  drawShape(data, size, [170, 196, 46, 120, 20], accentLight);
  drawShape(data, size, [296, 196, 46, 120, 20], accentLight);

  return encodePng(size, size, data);
}

const outDir = path.join(__dirname, '..', 'public');
const iconsDir = path.join(outDir, 'icons');
fs.mkdirSync(iconsDir, { recursive: true });

fs.writeFileSync(path.join(iconsDir, 'icon-192.png'), drawIcon(192));
fs.writeFileSync(path.join(iconsDir, 'icon-512.png'), drawIcon(512));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), drawIcon(180));

console.log('Icons generated:', iconsDir);
