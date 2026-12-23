const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { search, SITES } = require('../js/catalog.js');

test('search by number and by words', () => {
  const rows = [[1, 'Two Sum', 'two-sum', 1, 0], [15, '3Sum', '3sum', 2, 0], [167, 'Two Sum II', 'two-sum-ii', 2, 0]];
  assert.deepEqual(search(rows, '1').map(r => r[0]), [1, 15, 167]);
  assert.deepEqual(search(rows, '#15').map(r => r[0]), [15]);
  assert.deepEqual(search(rows, 'sum two').map(r => r[0]), [1, 167]);
  assert.deepEqual(search(rows, 'two', 2).map(r => r[0]), [167]);
  const tagged = [[1, 'A', 'a', 1, 0, [0], [1]], [2, 'B', 'b', 1, 0, [1], []]];
  assert.deepEqual(search(tagged, '', 0, 0).map(r => r[0]), [1]);
  assert.deepEqual(search(tagged, '', 0, -1, 1).map(r => r[0]), [1]);
});

test('every list file is well formed and holds no statements', () => {
  for (const site of Object.keys(SITES)) {
    const file = path.join(__dirname, `../catalog/${site}.json`);
    if (!fs.existsSync(file)) continue;
    const { rows } = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.ok(rows.length > 100, site);
    for (const r of rows) assert.ok(r.length === 7 && Number.isInteger(r[0]) && typeof r[1] === 'string' && r[1].length < 200 && /^[\w\-.%()',]+$/.test(r[2]), `${site} ${r}`);
  }
});

test('solved problems: the file is fresh, complete and readable', () => {
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, '../catalog/solved.json'), 'utf8')), now = require('../../tools/build-solved.js').build();
  assert.deepEqual({ ...j, updated: '' }, JSON.parse(JSON.stringify({ ...now, updated: '' })), 'run: node tools/build-solved.js');
  assert.equal(j.rows.length, 124);
  for (const r of j.rows) {
    const it = j.items[r[2]];
    assert.ok(it.text && it.tests.length && it.tests.every(t => t[0]), r[2]);
    for (const s of [it.brute, it.optimal]) for (const lang of ['cpp', 'java']) assert.ok(s[lang].split('\n').length >= 4, r[2]);
  }
});
