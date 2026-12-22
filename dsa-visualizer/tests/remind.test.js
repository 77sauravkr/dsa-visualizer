const test = require('node:test'), assert = require('node:assert'), crypto = require('crypto');
const { createHandler, allowed } = require('../api/remind.js');

const pair = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const jwk = pair.privateKey.export({ format: 'jwk' });
const env = { VAPID_PUBLIC_KEY: Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url'), VAPID_PRIVATE_KEY: jwk.d, CRON_SECRET: 's3' };

function setup(post) {
  const rows = new Map();
  const db = { put: async r => !!rows.set(r.endpoint, r), remove: async e => { rows.delete(e); }, all: async () => [...rows.values()] };
  const handler = createHandler(() => db, env, post);
  const call = async (method, body, headers = { 'content-type': 'application/json' }) => {
    let out; const res = { setHeader() {}, end(s) { out = { status: this.statusCode, body: JSON.parse(s) }; } };
    await handler({ method, body, headers }, res);
    return out;
  };
  return { rows, call };
}
const endpoint = 'https://fcm.googleapis.com/fcm/send/abc';

test('only real push services are accepted', () => {
  assert.ok(allowed(endpoint));
  for (const bad of ['http://fcm.googleapis.com/x', 'https://evil.example/x', 'https://fcm.googleapis.com.evil.example/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com:8443/x'])
    assert.ok(!allowed(bad), bad);
});

test('subscribe, then the cron pushes only those who have not solved today', async () => {
  const posts = [];
  const { rows, call } = setup(async (url, o) => { posts.push([url, o]); return { ok: true, status: 201 }; });
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  assert.equal((await call('POST', { endpoint, tz: 'Asia/Kolkata', last: '' })).status, 200);
  await call('POST', { endpoint: endpoint + '2', tz: 'Asia/Kolkata', last: today });
  assert.equal((await call('POST', { endpoint, tz: 'Nowhere/City', last: '' })).status, 400);
  assert.equal((await call('GET', null, { authorization: 'Bearer wrong' })).status, 401);
  assert.deepEqual((await call('GET', null, { authorization: 'Bearer s3' })).body, { sent: 1, of: 1 });
  assert.equal(posts[0][0], endpoint);
  // the signature must verify with the public key
  const [, jwt] = posts[0][1].headers.Authorization.match(/t=([^,]+)/), [h, p, sig] = jwt.split('.');
  assert.ok(crypto.verify('sha256', Buffer.from(h + '.' + p), { key: pair.publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')));
  assert.equal(JSON.parse(Buffer.from(p, 'base64url')).aud, 'https://fcm.googleapis.com');
  await call('DELETE', { endpoint });
  assert.equal(rows.size, 1);
});

test('a dead subscription is forgotten', async () => {
  const { rows, call } = setup(async () => ({ ok: false, status: 410 }));
  await call('POST', { endpoint, tz: 'UTC', last: '' });
  await call('GET', null, { authorization: 'Bearer s3' });
  assert.equal(rows.size, 0);
});
