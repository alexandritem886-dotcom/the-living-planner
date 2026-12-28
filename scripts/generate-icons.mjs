import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, '../public/icons');
mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c;
  const table = crc32.table || (crc32.table = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      c = n;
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
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const smooth = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

function blendPixel(px, i, r, g, b, a) {
  const alpha = clamp(a);
  px[i] = Math.round(mix(px[i], r, alpha));
  px[i + 1] = Math.round(mix(px[i + 1], g, alpha));
  px[i + 2] = Math.round(mix(px[i + 2], b, alpha));
  px[i + 3] = 255;
}

function drawCircle(px, W, cx, cy, r, color, alpha = 1, soft = 2.2) {
  const [cr, cg, cb] = hex(color);
  const x0 = Math.max(0, Math.floor(cx - r - soft - 1));
  const x1 = Math.min(W - 1, Math.ceil(cx + r + soft + 1));
  const y0 = Math.max(0, Math.floor(cy - r - soft - 1));
  const y1 = Math.min(W - 1, Math.ceil(cy + r + soft + 1));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      const a = (1 - smooth(r - soft, r + soft, d)) * alpha;
      if (a > 0.002) blendPixel(px, (y * W + x) * 4, cr, cg, cb, a);
    }
  }
}

function drawSparkle(px, W, cx, cy, size, color, alpha) {
  const [cr, cg, cb] = hex(color);
  for (let y = Math.max(0, Math.floor(cy - size - 3)); y <= Math.min(W - 1, cy + size + 3); y++) {
    for (let x = Math.max(0, Math.floor(cx - size - 3)); x <= Math.min(W - 1, cx + size + 3); x++) {
      const dx = Math.abs(x + 0.5 - cx);
      const dy = Math.abs(y + 0.5 - cy);
      const star = Math.pow(dx, 0.6) + Math.pow(dy, 0.6);
      const a = (1 - smooth(size * 0.82, size * 0.95, star)) * alpha;
      if (a > 0.002) blendPixel(px, (y * W + x) * 4, cr, cg, cb, a);
    }
  }
}

// Scale the motif into the maskable safe zone (80% centre circle) while keeping the gradient full-bleed.
function renderIcon(size, { maskable = false } = {}) {
  const W = size;
  const px = Buffer.alloc(W * W * 4);
  const scale = (W / 512) * (maskable ? 0.72 : 1);
  const center = W / 2;
  const X = (v) => center + (v - 256) * scale;
  const R = (r) => r * scale;
  const soft = (v) => Math.max(1.2, v * scale);

  const c1 = hex('#f9d4e6');
  const c2 = hex('#c9b4ef');
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const nx = x / W;
      const ny = y / W;
      const t = clamp(nx * 0.45 + ny * 0.55);
      const glow = Math.exp(-((nx - 0.22) ** 2 + (ny - 0.18) ** 2) * 5.5);
      const r = mix(mix(c1[0], c2[0], t), 255, glow * 0.35);
      const g = mix(mix(c1[1], c2[1], t), 248, glow * 0.35);
      const b = mix(mix(c1[2], c2[2], t), 252, glow * 0.35);
      const i = (y * W + x) * 4;
      px[i] = Math.round(r);
      px[i + 1] = Math.round(g);
      px[i + 2] = Math.round(b);
      px[i + 3] = 255;
    }
  }
  // soft halo
  drawCircle(px, W, X(256), X(262), R(178), '#ffffff', 0.22, soft(18));
  // petals
  const petals = 5;
  for (let i = 0; i < petals; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / petals;
    const cx = X(256 + Math.cos(angle) * 92);
    const cy = X(252 + Math.sin(angle) * 92);
    drawCircle(px, W, cx, cy, R(78), i % 2 === 0 ? '#fff7fb' : '#fdeaf4', 0.95, soft(2.4));
    drawCircle(px, W, cx, cy, R(44), '#f6c0da', 0.28, soft(10));
  }
  // center
  drawCircle(px, W, X(256), X(252), R(54), '#f3c56f', 1, soft(2.2));
  drawCircle(px, W, X(246), X(242), R(34), '#fbe4a8', 0.7, soft(8));
  // leaves
  drawCircle(px, W, X(160), X(392), R(30), '#8fb9a2', 0.85, soft(2.2));
  drawCircle(px, W, X(128), X(372), R(24), '#a7cdb6', 0.85, soft(2.2));
  // sparkles
  drawSparkle(px, W, X(400), X(108), R(26), '#ffffff', 0.92);
  drawSparkle(px, W, X(104), X(156), R(18), '#ffffff', 0.8);
  drawSparkle(px, W, X(414), X(384), R(20), '#fff7da', 0.85);
  return encodePng(W, W, px);
}

const outputs = [
  ['icon-192.png', 192, {}],
  ['icon-512.png', 512, {}],
  ['icon-maskable-192.png', 192, { maskable: true }],
  ['icon-maskable-512.png', 512, { maskable: true }],
  ['favicon-32.png', 32, {}],
];

for (const [name, size, options] of outputs) {
  writeFileSync(resolve(outDir, name), renderIcon(size, options));
}
writeFileSync(resolve(__dirname, '../public/apple-touch-icon.png'), renderIcon(180));
console.log(`Generated ${outputs.map(([name]) => name).join(', ')} and apple-touch-icon.png`);
