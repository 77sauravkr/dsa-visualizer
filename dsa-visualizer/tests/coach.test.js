// The failure coach: says nothing when the answer is right, and points at a sensible step and line when it is not.
const test = require('node:test');
const assert = require('node:assert');
const { diagnose } = require('../js/coach.js');

const arr = v => ({ t: 'a', v, n: v.length });
const run = (code, steps, extra) => ({ code, result: Object.assign({ steps, stats: {} }, extra) });
const code = 'def total(nums):\n    s = 0\n    for i in range(len(nums) - 1):\n        s += nums[i]\n    return s\n';
const step = (line, vars) => ({ line, vars, stack: [] });
const steps = [step(2, { nums: arr([1, 2, 3]) }), step(4, { nums: arr([1, 2, 3]), s: 0, i: 0 }), step(4, { nums: arr([1, 2, 3]), s: 1, i: 1 }), step(5, { nums: arr([1, 2, 3]), s: 3, i: 1 })];

test('a right answer, or nothing to compare with, gives no report', () => {
  assert.strictEqual(diagnose(run(code, steps, { result: 6 }), '6'), null);
  assert.strictEqual(diagnose(run(code, steps, { result: 3 }), ''), null);
  assert.strictEqual(diagnose(run(code, steps, { result: true }), 'True'), null);
});
test('a wrong answer names the step that set it and the positions never reached', () => {
  const d = diagnose(run(code, steps, { result: 3 }), '6');
  assert.match(d.title, /Returned 3, expected 6/);
  assert.strictEqual(d.step, 3);
  assert.ok(d.tips.some(t => /`i` only reached 1.*`nums` is 2/.test(t)), d.tips.join('\n'));
});
test('off by one is called out', () => {
  assert.ok(diagnose(run(code, steps, { result: 3 }), '4').tips.some(t => /off by exactly one/.test(t)));
});
test('reading past the end explains the valid positions', () => {
  const d = diagnose(run('x = nums[i]\n', [step(1, { nums: arr([5, 6]), i: 2 })], { error: { message: 'IndexError: list index out of range' } }), '');
  assert.strictEqual(d.line, 1);
  assert.ok(d.tips.some(t => /valid positions are 0 to 1/.test(t)), d.tips.join('\n'));
});
test('an endless loop points at the variable that does not move', () => {
  const loop = Array.from({ length: 50 }, () => step(2, { l: 0, r: 3 }));
  const d = diagnose(run('l = 0\nwhile l < r: pass\n', loop, { error: { limit: true, message: 'step limit reached' } }), '1');
  assert.strictEqual(d.line, 2);
  assert.ok(d.tips.some(t => /`l`, `r` does not change/.test(t)), d.tips.join('\n'));
});

test('the notebook counts repeats, but not the same run twice', () => {
  const G = require('../js/game.js'), s = G.fresh();
  const m = { kind: 'offbyone', id: 'sum', title: 'Count the Coins' };
  assert.ok(G.mistake(s, m, 1e6));
  assert.ok(!G.mistake(s, m, 1e6 + 1000));
  assert.ok(G.mistake(s, m, 1e6 + 700000));
  assert.ok(G.mistake(s, { kind: 'range', id: 'max', title: 'Find the Chief' }, 2e6));
  assert.ok(!G.mistake(s, { kind: 'nonsense', title: 'x' }, 3e6));
  assert.deepStrictEqual(G.habits(s).map(h => [h.kind, h.count]), [['offbyone', 2], ['range', 1]]);
});

test('backups carry the notebook, and clearing it stays cleared', () => {
  const L = require('../js/library.js');
  const note = at => ({ kind: 'zero', id: 'sum', title: 'x', at });
  const file = JSON.stringify(L.build({ game: { mistakes: [note(5), note(50)] } }));
  const mine = { game: { mistakes: [note(70)], clearedAt: 10 }, saved: [], questions: [], solutions: [] };
  const out = L.merge(mine, L.parse(file));
  assert.deepStrictEqual(out.game.mistakes.map(m => m.at), [70, 50]);
});
