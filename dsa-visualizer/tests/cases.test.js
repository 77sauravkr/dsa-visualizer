// Your own test cases: kept per question, checked against the level's inputs, and safe to sync and restore.
const test = require('node:test');
const assert = require('node:assert');
const C = require('../js/cases.js');
const L = require('../js/library.js');
const { ALL } = require('../js/levels.js');

test('cases are kept per question, in the order they were added, up to a limit', () => {
  let list = C.add([], 'level:sum', '[1]', '', 1, 'a').list;
  list = C.add(list, 'level:max', '[2]', '2', 2, 'b').list;
  list = C.add(list, 'level:sum', '[3]', '', 3, 'c').list;
  list = C.edit(list, 'a', '[9]', '9', 10);
  assert.deepStrictEqual(C.forQuestion(list, 'level:sum').map(c => [c.id, c.input, c.expected]), [['a', '[9]', '9'], ['c', '[3]', '']]);
  assert.deepStrictEqual(C.forQuestion(C.remove(list, 'a', 11), 'level:sum').map(c => c.id), ['c']);
  for (let i = 2; i < C.PER_QUESTION; i++) list = C.add(list, 'level:sum', String(i), '', 20 + i).list;
  assert.strictEqual(C.add(list, 'level:sum', 'x', ''), null);
});

test('the built-in tests of every level pass the input check', () => {
  for (const l of ALL) for (const [args] of l.tests) assert.strictEqual(C.problem(l, args), '', l.id + ' ' + JSON.stringify(args));
});

test('a wrong input is explained', () => {
  const l = ALL.find(x => x.id === 'twosum');
  assert.match(C.problem(l, [[1, 2]]), /2 values \(nums, target\).*You gave 1/);
  assert.match(C.problem(l, [5, 5]), /nums should be a list/);
  assert.match(C.problem(l, [[1], 'x']), /target should be a whole number/);
});

test('syncing keeps the later edit and does not bring deleted cases back; restoring a backup does', () => {
  const [a] = C.add([], 'level:sum', '[1]', '1', 5, 'a').list, gone = C.remove([a], 'a', 9);
  assert.strictEqual(C.merge(gone, [a])[0].gone, true);
  assert.strictEqual(C.merge([a], gone)[0].gone, true);
  assert.strictEqual(C.merge([a], C.edit([a], 'a', '[7]', '7', 8))[0].input, '[7]');
  assert.deepStrictEqual([C.merge(gone, [a], false)[0].gone, C.merge([a], gone, false)[0].gone], [false, false]);
});

test('a backup file carries the cases and drops broken ones', () => {
  const list = C.add([], 'url:https://leetcode.com/problems/two-sum/', '[1]\n2', '', 5, 'a').list;
  const file = JSON.stringify(L.build({ game: { cases: [...list, { id: '__proto__', q: 'x' }, { id: 'ok' }, 7] } }));
  const mine = { game: {}, saved: [], questions: [], solutions: [] };
  assert.deepStrictEqual(L.merge(mine, L.parse(file)).game.cases, list);
});
