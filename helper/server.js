#!/usr/bin/env node
// DSA Visualizer helper: compiles + runs your C++ / Java on THIS machine and serves the web app.
//   node helper/server.js            -> open http://127.0.0.1:7878
// Security: binds to 127.0.0.1 only, rejects foreign Origins, and requires a secret token, because
// a service that runs code must never be callable by an arbitrary website you happen to have open.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const exec = require('./lib/exec.js');
const problem = require('./lib/problem.js');

// Hosted mode (DSA_PUBLIC=1, used by the Dockerfile): no token and no static files; instead an Origin allow-list,
// per-IP rate limits, a small work queue and size caps, because this process runs strangers' code.
const PUBLIC = exec.PUBLIC;
const PORT = +(process.env.PORT || process.env.DSA_PORT || 7878);
const ALLOWED = (process.env.DSA_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
const MAX_PARALLEL = +(process.env.DSA_CONCURRENCY || 1), MAX_QUEUE = 6;
const RATE = +(process.env.DSA_RATE || 60);          // weighted requests per IP per minute
const ROOT = path.join(__dirname, '../dsa-visualizer');
const DIR = path.join(os.homedir(), '.dsa-helper');
const TOKEN_FILE = path.join(DIR, 'token');
let TOKEN = null;
if (!PUBLIC) {
  fs.mkdirSync(DIR, { recursive: true });
  try { TOKEN = fs.readFileSync(TOKEN_FILE, 'utf8').trim(); } catch (e) { /* first run */ }
}
if (!PUBLIC && !TOKEN) { TOKEN = crypto.randomBytes(24).toString('hex'); fs.writeFileSync(TOKEN_FILE, TOKEN, { mode: 0o600 }); }

// The published web page. Locally it may call this helper ("Run on: My computer") but still needs the token.
const SITE = process.env.DSA_SITE || 'https://dsa-visualizer-nu-nine.vercel.app';
// Traffic Tycoon's Code Lab runs its Java and C++ problems here too; https://localhost is its Android app.
const FRIENDS = ['https://traffic-tycoon-omega.vercel.app', 'https://localhost'];
const SELF = [`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`];
const EXTENSION = /^chrome-extension:\/\/[a-p]{32}$/;
const LOOPBACK = /^http:\/\/(127\.0\.0\.1|localhost):\d{1,5}$/;     // a page served by someone's own helper choosing "Online server"
const originOk = o => PUBLIC ? !!o && (ALLOWED.includes(o) || FRIENDS.includes(o) || LOOPBACK.test(o) || EXTENSION.test(o))
  : (!o || SELF.includes(o) || o === SITE || ALLOWED.includes(o) || EXTENSION.test(o));

// ---- hosted-mode guards
const hits = new Map();
setInterval(() => { const t = Date.now() - 60000; for (const [k, v] of hits) { const f = v.filter(x => x[0] > t); f.length ? hits.set(k, f) : hits.delete(k); } }, 60000).unref();
function clientIp(req) {
  const cf = req.headers['cf-connecting-ip']; if (cf) return String(cf);
  const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(x => x.trim()).filter(Boolean);
  return xff.length ? xff[xff.length - 1] : req.socket.remoteAddress;
}
function limited(req, weight) {
  const ip = clientIp(req), now = Date.now();
  const list = (hits.get(ip) || []).filter(x => x[0] > now - 60000);
  const used = list.reduce((a, x) => a + x[1], 0);
  if (used + weight > RATE) { hits.set(ip, list); return true; }
  list.push([now, weight]); hits.set(ip, list); return false;
}
let running = 0; const waiting = [];
async function slot(fn) {
  if (running >= MAX_PARALLEL) {
    if (waiting.length >= MAX_QUEUE) return { busy: true };
    await new Promise(r => waiting.push(r));
  }
  running++;
  try { return { value: await fn() }; } finally { running--; const n = waiting.shift(); if (n) n(); }
}
const WEIGHT = { '/analyze': 0.3, '/run': 2, '/probe': 8, '/problem': 3, '/health': 0 };

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.wasm': 'application/wasm' };

function cors(req, res) {
  const o = req.headers.origin;
  if (o && originOk(o)) {
    res.setHeader('Access-Control-Allow-Origin', o);
    res.setHeader('Access-Control-Allow-Headers', 'content-type, x-dsa-token');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.headers['access-control-request-private-network']) res.setHeader('Access-Control-Allow-Private-Network', 'true');
    res.setHeader('Vary', 'Origin');
  }
}
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
const readBody = req => new Promise((resolve, reject) => {
  let n = 0; const chunks = [];
  req.on('data', c => { n += c.length; if (n > (PUBLIC ? 3e5 : 8e6)) { reject(new Error('body too large')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  req.on('error', reject);
});

async function api(req, res, url) {
  if (url === '/health') {
    const t = await exec.tools();
    return send(res, 200, { ok: true, version: 1, hosted: PUBLIC, cpp: t.cpp, java: t.javaOk ? t.java : null, javac: t.javac, py: t.py });
  }
  const body = JSON.parse(await readBody(req) || '{}');
  if (PUBLIC) {
    if (String(body.code || '').length > 60000) return send(res, 200, { compileError: { message: 'That source file is too large (limit 60 KB).', line: null }, error: 'Source too large (limit 60 KB).', functions: [], indexMap: {} });
    if (JSON.stringify(body.args || []).length > 100000 || (body.runs || []).length > 12) return send(res, 200, { compileError: { message: 'Input too large for the hosted runner.', line: null } });
    if (url === '/analyze' || url === '/run' || url === '/probe') {
      const r = await slot(() => handle(url, body));
      if (r.busy) return send(res, 429, { error: 'The hosted runner is busy. Try again in a few seconds.' });
      return send(res, 200, r.value);
    }
  }
  return send(res, 200, await handle(url, body));
}

async function handle(url, body) {
  try {
    if (url === '/problem') {
      try { return await problem.fetchProblem(body.url, { leetcodeOnly: PUBLIC }); } catch (e) { return { error: e.message }; }
    }
    if (url === '/analyze') return await exec.analyze(body.lang, String(body.code || ''));
    if (url === '/run') {
      return await exec.run({ lang: body.lang, code: String(body.code || ''), entry: body.entry, args: body.args || [], mode: body.mode || 'trace',
        maxTrace: body.maxTrace, maxOps: PUBLIC ? Math.min(body.maxOps || 3000000, 3000000) : body.maxOps, timeRaw: !!body.timeRaw });
    }
    if (url === '/probe') {
      return await exec.probe({ lang: body.lang, code: String(body.code || ''), entry: body.entry, runs: body.runs || [], maxOps: body.maxOps });
    }
  } catch (e) {
    if (e.compile) return { compileError: { message: e.message, line: e.line || null } };
    return { compileError: { message: e.message, line: null } };
  }
  return { error: 'not found' };
}

function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.split('?')[0]);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    const ext = path.extname(file);
    if (rel === '/index.html') data = Buffer.from(data.toString('utf8').replace('<!--DSA_CONFIG-->', `<script>window.DSA_HELPER=${JSON.stringify({ url: '', token: TOKEN })}</script>`));
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  const isApi = ['/health', '/analyze', '/run', '/probe', '/problem'].includes(url);
  if (PUBLIC && (url === '/' || url === '/healthz')) { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('DSA Visualizer runner'); }
  if (!originOk(req.headers.origin)) { res.writeHead(403); return res.end('forbidden origin'); }
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  if (isApi) {
    if (PUBLIC) { if (limited(req, WEIGHT[url] || 1)) return send(res, 429, { error: 'Too many requests from your network. Wait a minute and try again.' }); }
    else if (req.headers['x-dsa-token'] !== TOKEN) return send(res, 401, { error: 'bad or missing token' });
    try { await api(req, res, url); } catch (e) { send(res, 500, { error: String(e && e.message || e) }); }
    return;
  }
  if (req.method !== 'GET' || PUBLIC) { res.writeHead(PUBLIC ? 404 : 405); return res.end(); }
  serveStatic(req, res, url);
});

server.listen(PORT, PUBLIC ? '0.0.0.0' : '127.0.0.1', async () => {
  if (PUBLIC) setInterval(() => exec.pruneCache(150 * 1024 * 1024, 24 * 3600 * 1000), 10 * 60 * 1000).unref();
  const pruned = exec.pruneCache(PUBLIC ? 150 * 1024 * 1024 : undefined);
  const t = await exec.tools();
  console.log(`\nDSA Visualizer helper  ->  http://127.0.0.1:${PORT}`);
  console.log(`  C++ : ${t.cpp || 'NOT FOUND (install Xcode command line tools / clang++)'}`);
  console.log(`  Java: ${t.javaOk ? t.java : 'NOT FOUND (install a JDK)'}`);
  if (!PUBLIC) { console.log(`  Use it from the web page (keep this private):\n      ${SITE}/#connect=${PORT}.${TOKEN}`); console.log(`  Token (paste into the browser extension once): ${TOKEN}`); console.log(`  Token file: ${TOKEN_FILE}`); }
  console.log(`  Build cache: ${exec.CACHE}  (auto-pruned to 300 MB / 14 days${pruned ? '; removed ' + pruned + ' old builds' : ''})\n`);
});
module.exports = { server };
