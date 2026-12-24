// The input shrinker: it only keeps cuts that still fail, and it has a working reference for every level.
const test = require('node:test');
const assert = require('node:assert');
const { shrink, candidates, referenceFor } = require('../js/shrink.js');
const { ALL, starter } = require('../js/levels.js');
const refs = require('../js/refs.js');

test('cuts a list down to the part that breaks the code', async () => {
  // the bug: the last element is never added
  const bad = a => a.slice(0, -1).reduce((x, y) => x + y, 0) !== a.reduce((x, y) => x + y, 0);
  const r = await shrink([[5, 3, 8, 1, 6, 4, 9, 2]], async ([a]) => bad(a));
  assert.strictEqual(r.args[0].length, 1);
});

test('keeps sorted lists sorted, counts in range and lists non-empty', () => {
  for (const [a, k] of candidates([[1, 2, 3, 4, 5, 6], 6])) {
    assert.ok(a.length >= 1 && k <= a.length);
    assert.deepStrictEqual(a, [...a].sort((x, y) => x - y));
  }
  assert.ok(candidates(['ab']).every(([s]) => s.length === 1));
  assert.deepStrictEqual(candidates([[7]]), []);
});

test('numbers only move when asked to', () => {
  assert.deepStrictEqual(candidates([10], { scalars: false }), []);
  assert.deepStrictEqual(candidates([10]), [[5], [9]]);
});

test('every level has a reference solution to compare with', () => {
  for (const level of ALL) assert.match(referenceFor(level, starter, refs) || '', /class Solution/, level.id);
});
