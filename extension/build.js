#!/usr/bin/env node
// Builds extension/dist/ (load it with chrome://extensions -> Developer mode -> Load unpacked).
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '../dsa-visualizer'), OUT = path.join(__dirname, 'dist');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'js/vendor'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'css'), { recursive: true });
for (const f of ['manifest.json', 'background.js', 'app.html', 'host.js']) fs.copyFileSync(path.join(__dirname, f), path.join(OUT, f));
for (const f of fs.readdirSync(path.join(SRC, 'js'))) { const p = path.join(SRC, 'js', f); if (fs.statSync(p).isFile()) fs.copyFileSync(p, path.join(OUT, 'js', f)); }
for (const f of ['css/style.css', 'css/ide.css', 'css/mobile.css', 'css/apple.css', 'icon.svg']) fs.copyFileSync(path.join(SRC, f), path.join(OUT, f));
fs.cpSync(path.join(SRC, 'catalog'), path.join(OUT, 'catalog'), { recursive: true });
for (const f of ['leetcode.js', 'leetcode-main.js']) fs.copyFileSync(path.join(__dirname, f), path.join(OUT, f));
// sandbox.html = the app, with the bridge loaded first and no served-by-helper config placeholder
let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
html = html.replace('<!--DSA_CONFIG-->', '').replace('<link rel="manifest" href="manifest.webmanifest">', '').replace('<script src="js/helper.js"></script>', '<script src="js/bridge-sandbox.js"></script>\n<script src="js/helper.js"></script>');
fs.writeFileSync(path.join(OUT, 'sandbox.html'), html);
// icons (simple generated PNGs)
const zlib = require('zlib');
function png(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; for (let x = 0; x < size; x++) {
    const o = y * (size * 4 + 1) + 1 + x * 4, c = size / 2, d = Math.abs(x - c) + Math.abs(y - c), inside = d < size * 0.42;
    raw[o] = inside ? 56 : 11; raw[o + 1] = inside ? 189 : 16; raw[o + 2] = inside ? 248 : 32; raw[o + 3] = 255; } }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
for (const s of [16, 48, 128]) fs.writeFileSync(path.join(OUT, `icon${s}.png`), png(s));
let bytes = 0; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : bytes += fs.statSync(p).size; } })(OUT);
console.log('built extension/dist  (' + (bytes / 1024).toFixed(0) + ' KB)');
