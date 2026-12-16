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

const PORT = +(process.env.DSA_PORT || 7878);
const ROOT = path.join(__dirname, '../dsa-visualizer');
const DIR = path.join(os.homedir(), '.dsa-helper');
const TOKEN_FILE = path.join(DIR, 'token');
fs.mkdirSync(DIR, { recursive: true });
let TOKEN;
try { TOKEN = fs.readFileSync(TOKEN_FILE, 'utf8').trim(); } catch (e) { /* first run */ }
if (!TOKEN) { TOKEN = crypto.randomBytes(24).toString('hex'); fs.writeFileSync(TOKEN_FILE, TOKEN, { mode: 0o600 }); }

const SELF = [`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`];
const originOk = o => !o || SELF.includes(o) || /^chrome-extension:\/\/[a-p]{32}$/.test(o);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };

function cors(req, res) {
  const o = req.headers.origin;
  if (o && originOk(o)) {
    res.setHeader('Access-Control-Allow-Origin', o);
    res.setHeader('Access-Control-Allow-Headers', 'content-type, x-dsa-token');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Vary', 'Origin');
  }
}
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
const readBody = req => new Promise((resolve, reject) => {
  let n = 0; const chunks = [];
  req.on('data', c => { n += c.length; if (n > 8e6) { reject(new Error('body too large')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  req.on('error', reject);
});

async function api(req, res, url) {
  if (url === '/health') {
    const t = await exec.tools();
    return send(res, 200, { ok: true, version: 1, cpp: t.cpp, java: t.javaOk ? t.java : null, javac: t.javac });
  }
  const body = JSON.parse(await readBody(req) || '{}');
  try {
    if (url === '/problem') {
      try { return send(res, 200, await problem.fetchProblem(body.url)); } catch (e) { return send(res, 200, { error: e.message }); }
    }
    if (url === '/analyze') return send(res, 200, await exec.analyze(body.lang, String(body.code || '')));
    if (url === '/run') {
      const r = await exec.run({ lang: body.lang, code: String(body.code || ''), entry: body.entry, args: body.args || [], mode: body.mode || 'trace',
        maxTrace: body.maxTrace, maxOps: body.maxOps, timeRaw: !!body.timeRaw });
      return send(res, 200, r);
    }
    if (url === '/probe') {
      return send(res, 200, await exec.probe({ lang: body.lang, code: String(body.code || ''), entry: body.entry, runs: body.runs || [], maxOps: body.maxOps }));
    }
  } catch (e) {
    if (e.compile) return send(res, 200, { compileError: { message: e.message, line: e.line || null } });
    return send(res, 200, { compileError: { message: e.message, line: null } });
  }
  send(res, 404, { error: 'not found' });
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
  if (!originOk(req.headers.origin)) { res.writeHead(403); return res.end('forbidden origin'); }
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  if (isApi) {
    if (req.headers['x-dsa-token'] !== TOKEN) return send(res, 401, { error: 'bad or missing token' });
    try { await api(req, res, url); } catch (e) { send(res, 500, { error: String(e && e.message || e) }); }
    return;
  }
  if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
  serveStatic(req, res, url);
});

server.listen(PORT, '127.0.0.1', async () => {
  const pruned = exec.pruneCache();
  const t = await exec.tools();
  console.log(`\nDSA Visualizer helper  ->  http://127.0.0.1:${PORT}`);
  console.log(`  C++ : ${t.cpp || 'NOT FOUND (install Xcode command line tools / clang++)'}`);
  console.log(`  Java: ${t.javaOk ? t.java : 'NOT FOUND (install a JDK)'}`);
  console.log(`  Token (paste into the browser extension once): ${TOKEN}`);
  console.log(`  Token file: ${TOKEN_FILE}`);
  console.log(`  Build cache: ${path.join(DIR, 'cache')}  (auto-pruned to 300 MB / 14 days${pruned ? '; removed ' + pruned + ' old builds' : ''})\n`);
});
module.exports = { server };
