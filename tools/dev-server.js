#!/usr/bin/env node
// Serves the web app with /api/sync kept in memory, to try sync locally without a database.  PORT=8799 node tools/dev-server.js
const http = require('http'), fs = require('fs'), path = require('path');
const { createHandler } = require('../dsa-visualizer/api/sync.js');
const memory = require('./memory-store.js');
const remind = require('../dsa-visualizer/api/remind.js').createHandler(() => pushes, process.env);
const rows = new Map(), pushes = { put: async r => !!rows.set(r.endpoint, r), remove: async e => { rows.delete(e); }, all: async () => [...rows.values()] };
const ROOT = path.join(__dirname, '../dsa-visualizer'), db = memory(), sync = createHandler(() => db);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/sync' || url.pathname === '/api/remind') {
    let body = '';
    req.on('data', d => { body += d; if (body.length > 4e6) req.destroy(); });
    req.on('end', () => { try { req.body = body ? JSON.parse(body) : undefined; } catch (e) { req.body = undefined; } (url.pathname === '/api/sync' ? sync : remind)(req, res); });
    return;
  }
  const file = path.join(ROOT, path.normalize(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => { if (err) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(data); });
}).listen(+process.env.PORT || 8799, '127.0.0.1');
