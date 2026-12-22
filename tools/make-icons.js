#!/usr/bin/env node
// Draws the app's PNG icons (the same </> mark as icon.svg). Phones need PNGs to install the app.  node tools/make-icons.js
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const OUT = path.join(__dirname, '../dsa-visualizer/icons');
const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4), sum = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type), data]); len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
// distance from a point to a line segment
const seg = (x, y, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - ax - t * dx, y - ay - t * dy); };
const STROKES = [
  [[255, 161, 22], 3, [[22, 20], [10, 32], [22, 44]]],
  [[255, 161, 22], 3, [[42, 20], [54, 32], [42, 44]]],
  [[239, 241, 246], 2.5, [[36, 16], [28, 48]]]
];
function png(size, scale) {                     // scale < 1 leaves the safe margin Android needs for "maskable" icons
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const x = ((px + .5) / size * 64 - 32) / scale + 32, y = ((py + .5) / size * 64 - 32) / scale + 32;
    let col = [38, 38, 38];
    for (const [c, half, pts] of STROKES) {
      const d = Math.min(...pts.slice(1).map((p, i) => seg(x, y, pts[i], p)));
      const a = Math.max(0, Math.min(1, (half - d) * size * scale / 64 + .5));     // one pixel of smoothing
      col = col.map((v, i) => Math.round(v + (c[i] - v) * a));
    }
    raw.set(col, py * (size * 3 + 1) + 1 + px * 3);
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
fs.mkdirSync(OUT, { recursive: true });
for (const [name, size, scale] of [['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['maskable-512.png', 512, .75], ['apple-touch-icon.png', 180, .95]]) fs.writeFileSync(path.join(OUT, name), png(size, scale));
