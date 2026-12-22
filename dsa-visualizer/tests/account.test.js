const test = require('node:test'), assert = require('node:assert');
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: k => { mem.delete(k); } };
const A = require('../js/account.js');

test('each login gets its own space; the first keeps what was already there', async () => {
  assert.deepEqual(A.session(), { name: '', locked: false, ns: '' });
  await A.create('Owner', 'secret1');
  assert.deepEqual(A.session(), { name: 'owner', locked: false, ns: '' });
  A.logout();
  assert.deepEqual(A.session(), { name: '', locked: true, ns: '@locked' });      // signed out never shows the owner's data
  await A.create('friend', 'secret2');
  assert.equal(A.session().ns, '@friend');
  await assert.rejects(A.create('owner', 'another1'), /taken/);
  await assert.rejects(A.create('x y', 'another1'), /Username/);
  await assert.rejects(A.create('third', '123'), /6 characters/);
  A.logout();
  await assert.rejects(A.login('owner', 'secret2'), /Wrong/);
  await assert.rejects(A.login('constructor', 'secret2'), /Wrong/);
  await A.login('owner', 'secret1');
  assert.equal(A.session().ns, '');
  assert.ok(!mem.get('dsa.users').includes('secret1'));
});
