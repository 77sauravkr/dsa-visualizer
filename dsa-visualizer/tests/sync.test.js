// Cloud sync: the server only ever holds ciphertext, refuses bad or stale writes, and merging devices loses nothing.
const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/library.js');
const S = require('../js/sync.js');
const { createHandler } = require('../api/sync.js');
const memory = require('../../tools/memory-store.js');

function call(handler, method, id, body) {
  return new Promise(resolve => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(text) { resolve({ status: this.statusCode, body: JSON.parse(text), headers: this.headers }); } };
    handler({ method, headers: id ? { 'x-sync-id': id } : {}, body }, res);
  });
}

test('encryption: round trip, and another key cannot open it', async () => {
  const key = S.newKey();
  assert.ok(S.isKey(key));
  const a = await S.derive(key), b = await S.derive(S.newKey());
  const blob = await S.seal(a.aes, 'class Solution {} // मेरा code');
  assert.ok(!Buffer.from(blob, 'base64').toString().includes('Solution'));
  assert.equal(await S.open(a.aes, blob), 'class Solution {} // मेरा code');
  await assert.rejects(S.open(b.aes, blob));
});

test('server: stores by hashed id, rejects stale writes, bad input and missing database', async () => {
  const db = memory(), h = createHandler(() => db), id = 'a'.repeat(64);
  assert.deepEqual((await call(h, 'GET', id)).body, { rev: 0, blob: null });
  assert.equal((await call(h, 'PUT', id, { rev: 0, blob: 'AAAA' })).body.rev, 1);
  assert.equal((await call(h, 'PUT', id, { rev: 0, blob: 'BBBB' })).status, 409);
  assert.equal((await call(h, 'PUT', id, { rev: 1, blob: 'BBBB' })).body.rev, 2);
  assert.equal((await call(h, 'PUT', id, { rev: 1, blob: 'CCCC' })).status, 409);
  assert.equal((await call(h, 'PUT', id, { rev: 2, blob: '<script>' })).status, 400);
  assert.equal((await call(h, 'PUT', id, { rev: 2, blob: 'A'.repeat(3000001) })).status, 413);
  assert.equal((await call(h, 'GET', 'nope')).status, 400);
  assert.ok(!db.rows.has(id));                                          // only its hash is stored
  assert.equal((await call(h, 'GET', id)).headers['access-control-allow-origin'], undefined);
  await call(h, 'DELETE', id);
  assert.equal(db.rows.size, 0);
  assert.equal((await call(createHandler(() => null), 'GET', id)).status, 503);
});

const game = extra => Object.assign({ xp: 0, done: {}, hinted: {}, streak: 0, lastDay: '', badges: [], combo: 0, code: {}, codeAt: {}, days: {}, review: {}, contests: [] }, extra);
const dev = extra => Object.assign({ game: game(), saved: [], questions: [], solutions: [], deleted: {} }, extra);
const remote = d => L.parse(JSON.stringify(L.build(d)));
const item = (id, ts) => ({ id, name: id, ts, lang: 'py', sols: [{ label: 'A', codes: {}, entry: {} }] });

test('sync merge: newer draft wins, a real clash keeps both, deletes stick, progress adds up', () => {
  const mine = dev({ game: game({ xp: 40, code: { sum: { py: 'old' }, max: { py: 'mine' } }, codeAt: { sum: { py: 5 }, max: { py: 30 } }, days: { '2026-12-22': 1 } }), saved: [item('s1', 1)] });
  const theirs = remote(dev({ game: game({ xp: 40, code: { sum: { py: 'new' }, max: { py: 'theirs' } }, codeAt: { sum: { py: 9 }, max: { py: 40 } }, days: { '2026-12-21': 2 },
    review: { sum: { stage: 1, due: '2026-12-29' } }, contests: [{ at: 1, score: 5 }] }), deleted: { s1: 2 } }));
  const out = L.merge(mine, theirs, { since: 20, xpFloor: () => 100 });
  assert.deepEqual([out.game.code.sum.py, out.game.code.max.py], ['new', 'theirs']);
  assert.deepEqual(out.solutions.map(s => s.code), ['mine']);            // only max changed on both sides since the last sync
  assert.equal(out.game.xp, 100);
  assert.deepEqual(Object.keys(out.game.days).sort(), ['2026-12-21', '2026-12-22']);
  assert.equal(out.game.review.sum.stage, 1);
  assert.equal(out.game.contests.length, 1);
  assert.deepEqual(out.saved, []);
  assert.equal(L.fingerprint(out), L.fingerprint(L.merge(out, remote(out), { since: 50 })));   // nothing new → no upload
});

test('restoring a backup brings a deleted item back and keeps it', () => {
  const out = L.merge(dev({ deleted: { s1: 50 } }), remote(dev({ saved: [item('s1', 1)] })), { now: 90 });
  assert.equal(out.saved.length, 1);
  assert.equal(L.merge(out, remote(dev({ deleted: { s1: 50 } })), { since: 0 }).saved.length, 1);
});
