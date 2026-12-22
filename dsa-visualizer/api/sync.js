/* /api/sync — stores one encrypted blob per sync key. The server never sees the key, names or code: only ciphertext.
   Needs a Postgres database (Vercel → Storage → Neon), which sets DATABASE_URL. Without it, answers "not set up". */
'use strict';
const crypto = require('crypto');
const MAX_BLOB = 3e6, MAX_ROWS = 2000;       // keeps one stranger from filling a free database

function postgres(url) {
  const { neon } = require('@neondatabase/serverless');
  const sql = neon(url);
  let ready;
  const q = async (text, args) => {
    ready = ready || sql.query('CREATE TABLE IF NOT EXISTS dsa_sync (id text PRIMARY KEY, rev integer NOT NULL, blob text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())')
      .catch(e => { ready = null; throw e; });
    await ready;
    return sql.query(text, args);
  };
  return {
    get: async id => (await q('SELECT rev, blob FROM dsa_sync WHERE id = $1', [id]))[0],
    insert: async (id, blob) => (await q(`INSERT INTO dsa_sync (id, rev, blob) SELECT $1, 1, $2 WHERE (SELECT count(*) FROM dsa_sync) < ${MAX_ROWS} ON CONFLICT (id) DO NOTHING RETURNING rev`, [id, blob])).length > 0,
    update: async (id, rev, blob) => (await q('UPDATE dsa_sync SET rev = rev + 1, blob = $3, updated_at = now() WHERE id = $1 AND rev = $2 RETURNING rev', [id, rev, blob])).length > 0,
    remove: async id => { await q('DELETE FROM dsa_sync WHERE id = $1', [id]); }
  };
}

function createHandler(store) {
  return async function handler(req, res) {
    const send = (status, body) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(body)); };
    try {
      const db = store();
      if (!db) return send(503, { error: 'Cloud sync is not set up on the server yet.' });
      // no CORS headers on purpose: a custom header from another website fails the browser's preflight
      const token = String(req.headers['x-sync-id'] || '');
      if (!/^[a-f0-9]{64}$/.test(token)) return send(400, { error: 'Bad request.' });
      const id = crypto.createHash('sha256').update(token).digest('hex');    // a leaked table cannot be used to overwrite anyone
      if (req.method === 'GET') { const row = await db.get(id); return send(200, row ? { rev: row.rev, blob: row.blob } : { rev: 0, blob: null }); }
      if (req.method === 'DELETE') { await db.remove(id); return send(200, { ok: true }); }
      if (req.method !== 'PUT') return send(405, { error: 'Method not allowed.' });
      const { rev, blob } = req.body || {};
      if (!Number.isInteger(rev) || rev < 0 || typeof blob !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(blob)) return send(400, { error: 'Bad request.' });
      if (blob.length > MAX_BLOB) return send(413, { error: 'Too much data to sync. Download a backup and delete old saved items.' });
      const ok = rev === 0 ? await db.insert(id, blob) : await db.update(id, rev, blob);
      return ok ? send(200, { rev: rev + 1 }) : send(409, { error: 'Changed on another device. Try again.' });
    } catch (e) {
      console.error('sync', e.message);
      return send(500, { error: 'The sync server had a problem.' });
    }
  };
}

let pg;
module.exports = createHandler(() => process.env.DATABASE_URL ? (pg = pg || postgres(process.env.DATABASE_URL)) : null);
module.exports.createHandler = createHandler;
