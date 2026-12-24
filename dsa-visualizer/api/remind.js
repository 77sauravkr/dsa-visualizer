/* /api/remind — the daily reminder. Stores a push address, time zone and last solved day per device; a daily cron
   (vercel.json) sends an empty push to whoever has not solved anything yet. Needs DATABASE_URL, VAPID_PUBLIC_KEY,
   VAPID_PRIVATE_KEY (node tools/make-vapid.js) and CRON_SECRET. Without them it answers "not set up". */
'use strict';
const crypto = require('crypto');
const MAX_ROWS = 2000;
// only real push services: otherwise anyone could make this server post to any address
const HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.notify\.windows\.com$/];
function allowed(endpoint) {
  try { const u = new URL(endpoint); return u.protocol === 'https:' && !u.port && !u.username && HOSTS.some(h => h.test(u.hostname)) && endpoint.length <= 1000; }
  catch (e) { return false; }
}
const dayIn = (tz, date) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const b64 = x => Buffer.from(x).toString('base64url');

// VAPID (RFC 8292): a short signed note saying who is sending
function authorization(endpoint, pub, priv, now = Date.now()) {
  const point = Buffer.from(pub, 'base64url');
  const key = crypto.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: priv, x: b64(point.subarray(1, 33)), y: b64(point.subarray(33)) } });
  const body = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' +
    b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: 'https://dsa-visualizer-nu-nine.vercel.app' }));
  return `vapid t=${body}.${b64(crypto.sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' }))}, k=${pub}`;
}

function postgres(url) {
  const { neon } = require('@neondatabase/serverless');
  const sql = neon(url);
  let ready;
  const q = async (text, args) => {
    ready = ready || sql.query('CREATE TABLE IF NOT EXISTS dsa_push (endpoint text PRIMARY KEY, tz text NOT NULL, last text NOT NULL)').catch(e => { ready = null; throw e; });
    await ready;
    return sql.query(text, args);
  };
  return {
    put: async r => (await q(`INSERT INTO dsa_push (endpoint, tz, last) SELECT $1, $2, $3 WHERE (SELECT count(*) FROM dsa_push) < ${MAX_ROWS} OR EXISTS (SELECT 1 FROM dsa_push WHERE endpoint = $1)
      ON CONFLICT (endpoint) DO UPDATE SET tz = $2, last = $3 RETURNING endpoint`, [r.endpoint, r.tz, r.last])).length > 0,
    remove: async endpoint => { await q('DELETE FROM dsa_push WHERE endpoint = $1', [endpoint]); },
    all: async () => q('SELECT endpoint, tz, last FROM dsa_push', [])
  };
}

function createHandler(store, env = process.env, post = fetch) {
  return async function handler(req, res) {
    const send = (status, body) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(body)); };
    try {
      const db = store(), pub = env.VAPID_PUBLIC_KEY, priv = env.VAPID_PRIVATE_KEY;
      if (!db || !pub || !priv) {
        // the page asks on every load whether reminders exist: "not yet" is an answer, not a failure
        if (req.method === 'GET' && !req.headers.authorization) return send(200, { key: null });
        return send(503, { error: 'Reminders are not set up on the server yet.' });
      }
      if (req.method === 'GET' && req.headers.authorization) {          // the daily cron
        if (!env.CRON_SECRET || req.headers.authorization !== `Bearer ${env.CRON_SECRET}`) return send(401, { error: 'No.' });
        const due = (await db.all()).filter(r => r.last !== dayIn(r.tz, new Date()));
        let sent = 0;
        for (let i = 0; i < due.length; i += 20) await Promise.all(due.slice(i, i + 20).map(async r => {
          try {
            const out = await post(r.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), headers: { TTL: '43200', Authorization: authorization(r.endpoint, pub, priv) } });
            if (out.status === 404 || out.status === 410) await db.remove(r.endpoint);     // the device unsubscribed
            else if (out.ok) sent++;
          } catch (e) { console.error('remind', e.message); }
        }));
        return send(200, { sent, of: due.length });
      }
      if (req.method === 'GET') return send(200, { key: pub });
      // JSON content type: another website cannot send it without a preflight, which fails (no CORS headers here)
      if (!/^application\/json/.test(req.headers['content-type'] || '')) return send(400, { error: 'Bad request.' });
      const { endpoint, tz, last } = req.body || {};
      if (typeof endpoint !== 'string' || !allowed(endpoint)) return send(400, { error: 'This browser\'s push service is not supported.' });
      if (req.method === 'DELETE') { await db.remove(endpoint); return send(200, { ok: true }); }
      if (req.method !== 'POST') return send(405, { error: 'Method not allowed.' });
      try { if (typeof tz !== 'string' || tz.length > 60) throw 0; dayIn(tz, new Date()); } catch (e) { return send(400, { error: 'Bad request.' }); }
      if (typeof last !== 'string' || !/^(\d{4}-\d\d-\d\d)?$/.test(last)) return send(400, { error: 'Bad request.' });
      return await db.put({ endpoint, tz, last }) ? send(200, { ok: true }) : send(507, { error: 'The reminder list is full.' });
    } catch (e) {
      console.error('remind', e.message);
      return send(500, { error: 'The reminder server had a problem.' });
    }
  };
}

let pg;
module.exports = createHandler(() => process.env.DATABASE_URL ? (pg = pg || postgres(process.env.DATABASE_URL)) : null);
Object.assign(module.exports, { createHandler, authorization, allowed });
