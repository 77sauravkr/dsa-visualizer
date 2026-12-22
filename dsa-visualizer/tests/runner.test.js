// Runner choice: safe input parsing, the browser's copy of the Python tracer, and who may call the local helper.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), os = require('os');
const { spawn } = require('child_process');
const { parse } = require('../js/literal.js');

test('input literals are read without being executed', () => {
  assert.deepStrictEqual(parse('[1, -2.5, 1e3, "a\\n", \'b\', true, null, None,]'), [1, -2.5, 1000, 'a\n', 'b', true, null, null]);
  assert.deepStrictEqual(parse('list([1,2])'), [1, 2]);
  assert.deepStrictEqual(parse('tree([3, null, 4])'), [3, null, 4]);
  assert.deepStrictEqual(parse('{a: 1, "b": [2]}'), { a: 1, b: [2] });
  for (const bad of ['alert(1)', '(()=>1)()', 'globalThis', '[1].map(x=>x)', 'localStorage', '"a"+"b"', 'constructor', '[1,,2]', 'abc'])
    assert.throws(() => parse(bad), SyntaxError, bad);
  assert.strictEqual(({}).polluted, undefined);
  parse('{"__proto__": {"polluted": 1}}');
  assert.strictEqual(({}).polluted, undefined);
});

test('the browser runs the same Python tracer as the helper (cp helper/native/pytrace.py dsa-visualizer/py/)', () => {
  const read = p => fs.readFileSync(path.join(__dirname, p), 'utf8');
  assert.strictEqual(read('../py/pytrace.py'), read('../../helper/native/pytrace.py'));
});

test('local helper: the published page may connect, other sites may not, and the token is still required', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsa-home-')), port = 20000 + Math.floor(Math.random() * 20000);
  const env = Object.assign({}, process.env, { HOME: home, DSA_PORT: String(port), DSA_CACHE: path.join(home, 'cache') });
  delete env.PORT; delete env.DSA_PUBLIC;
  const p = spawn(process.execPath, [path.join(__dirname, '../../helper/server.js')], { env });
  t.after(() => { p.kill(); fs.rmSync(home, { recursive: true, force: true }); });
  let out = '';
  await new Promise((resolve, reject) => { p.stdout.on('data', d => { out += d; if (/#connect=/.test(out)) resolve(); }); p.on('exit', c => reject(new Error('helper exited ' + c))); });
  const token = out.match(new RegExp('#connect=' + port + '\\.([a-f0-9]{48})'))[1];
  const health = (origin, tok) => fetch(`http://127.0.0.1:${port}/health`, { headers: { origin, 'x-dsa-token': tok } });
  const site = 'https://dsa-visualizer-nu-nine.vercel.app';
  assert.strictEqual((await health(site, token)).status, 200);
  assert.strictEqual((await health(site, '')).status, 401);
  assert.strictEqual((await health('https://evil.example', token)).status, 403);
  const pre = await fetch(`http://127.0.0.1:${port}/run`, { method: 'OPTIONS', headers: { origin: site, 'access-control-request-private-network': 'true' } });
  assert.strictEqual(pre.status, 204);
  assert.strictEqual(pre.headers.get('access-control-allow-origin'), site);
  assert.strictEqual(pre.headers.get('access-control-allow-private-network'), 'true');
});
