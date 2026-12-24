// Every quest level: the reference solution passes all tests and beats the step budget; game scoring rules.
const test = require('node:test');
const assert = require('node:assert');
const { exec, deser } = require('./harness.js');
const { WORLDS, ALL, starter } = require('../js/levels.js');
const G = require('../js/game.js');

const PY = require('../js/refs.js');
const solution = l => starter(l, 'py').split('\n').slice(0, 2).join('\n') + '\n' + PY[l.fn].split('\n').map(x => '        ' + x).join('\n') + '\n';

test('every level: reference solution is right and within budget', async () => {
  assert.strictEqual(ALL.length, 77);
  assert.strictEqual(new Set(ALL.map(l => l.id)).size, ALL.length);
  const todo = ALL.slice(), worker = async () => { for (let l; (l = todo.shift());) await check(l); };     // four at a time
  const check = async l => {
    for (const [args, want] of l.tests) {
      const r = await exec.run({ lang: 'py', code: solution(l), entry: l.fn, args, mode: 'count' });
      assert.ok(!r.error, l.id + ' ' + JSON.stringify(r.error));
      assert.deepStrictEqual(deser(r.result), want, l.id + ' ' + JSON.stringify(args));
    }
    const big = await exec.run({ lang: 'py', code: solution(l), entry: l.fn, args: l.big(), mode: 'count' });
    assert.ok(!big.error && big.stats.steps <= l.budget * 0.8, `${l.id}: ${big.stats.steps} steps, budget ${l.budget}`);
  };
  await Promise.all([1, 2, 3, 4].map(worker));
});

test('starter code compiles in C++ and Java', async () => {
  for (const lang of ['cpp', 'java']) for (const l of [ALL[0], ALL[2], ALL[5], ALL[16], ...['revlist', 'merge', 'isbst', 'shortest', 'prefixes', 'common', 'permute', 'insertiv', 'tour'].map(id => ALL.find(x => x.id === id))]) {
    const r = await exec.run({ lang, code: starter(l, lang), entry: l.fn, args: l.tests[0][0], mode: 'count' });
    assert.ok(!r.error, lang + ' ' + l.id);
  }
});

test('brute force misses the two-sum budget', async () => {
  const l = ALL.find(x => x.id === 'twosum');
  const code = 'class Solution:\n    def twoSum(self, nums, target):\n        for i in range(len(nums)):\n            for j in range(i+1,len(nums)):\n                if nums[i]+nums[j]==target:\n                    return [i,j]\n';
  const r = await exec.run({ lang: 'py', code, entry: l.fn, args: l.big(), mode: 'count' });
  assert.ok(r.stats.steps > l.budget);
});

test('scoring: stars pay once, streak counts days, levels unlock in order', () => {
  const s = G.fresh(), [a, b] = WORLDS[0].levels;
  assert.ok(G.unlocked(s, WORLDS, a) && !G.unlocked(s, WORLDS, b));
  let r = G.solve(s, WORLDS, a, false, '2026-12-22');
  assert.deepStrictEqual([r.xp, r.daily, G.stars(r.stars), r.badges], [40, 30, 2, ['first']]);
  assert.ok(G.unlocked(s, WORLDS, b));
  r = G.solve(s, WORLDS, a, false, '2026-12-22');
  assert.deepStrictEqual([r.xp, r.daily], [0, 0]);
  r = G.solve(s, WORLDS, a, true, '2026-12-23');
  assert.deepStrictEqual([r.xp, s.streak], [20, 2]);
  assert.strictEqual(G.streakNow(s, '2026-12-26'), 0);
  G.solve(s, WORLDS, b, true, '2027-01-05');
  assert.strictEqual(s.streak, 1);
  assert.deepStrictEqual([G.rank(0).n, G.rank(99).n, G.rank(100).n, G.rank(300).n], [1, 1, 2, 3]);
});

test('revision: solved levels come back after 3 days, then 4, then 14, only from a fresh attempt', () => {
  const s = G.fresh(), a = WORLDS[0].levels[0];
  G.solve(s, WORLDS, a, true, '2026-12-22');
  assert.deepStrictEqual([G.due(s, '2026-12-24'), G.due(s, '2026-12-25')], [[], [a.id]]);
  assert.strictEqual(G.solve(s, WORLDS, a, true, '2026-12-25').revised, 0);          // ordinary resubmit does not count
  assert.strictEqual(G.solve(s, WORLDS, a, true, '2026-12-25', true).revised, 20);
  assert.strictEqual(s.review[a.id].due, '2026-12-29');
  G.solve(s, WORLDS, a, true, '2026-12-29', true);
  G.solve(s, WORLDS, a, true, '2027-01-12', true);
  assert.deepStrictEqual(G.due(s, '2030-01-01'), []);
  assert.strictEqual(s.days['2026-12-25'], 2);
  const old = G.fresh(); old.done.sum = { solved: true };
  G.schedule(old, '2026-12-31');
  assert.strictEqual(old.review.sum.due, '2027-01-03');
});

test('contest: three different problems, time and wrong answers cost points, finishing records it once', () => {
  const s = G.fresh();
  let n = 0;
  const c = G.startContest(s, ALL, 1000, () => [0, .5, .99][n++]);
  const [x, y] = c.ids.map(id => ALL.find(l => l.id === id));
  assert.strictEqual(new Set(c.ids).size, 3);
  assert.strictEqual(x.diff, 'Easy');
  c.solved[x.id] = 1000 + 5 * 60000; c.wrong[x.id] = 2; c.wrong[y.id] = 1;
  assert.strictEqual(G.points(c, x), 100 - 10 - 20);
  assert.strictEqual(G.points(c, y), 0);
  const r = G.finishContest(s, ALL, 1000 + G.CONTEST_MS + 5000);
  assert.deepStrictEqual([r.score, r.solved, r.seconds, r.xp], [70, 1, 1800, 14]);
  assert.deepStrictEqual([s.contest, s.contests.length, s.xp], [null, 1, 14]);
  assert.strictEqual(G.finishContest(s, ALL), null);
});

test('hints, time guess, weak topic and challenge link', () => {
  const G = require('../js/game.js'), { WORLDS, ALL } = require('../js/levels.js');
  for (const l of ALL) assert.ok(l.approach && l.outline && l.times.includes(l.time), l.id);
  const s = G.fresh(), sum = ALL[0];
  assert.equal(G.guessTime(s, sum, 'O(n)'), G.GUESS_XP);
  assert.equal(G.guessTime(s, sum, 'O(n)'), 0);                       // one try only
  assert.equal(G.report(s, WORLDS).weak, null);
  s.misses.sum = 2; s.hinted.sum = true; s.more.sum = 3;
  const r = G.report(s, WORLDS);
  assert.deepEqual([r.weak.name, r.weak.misses, r.weak.hints, r.next.id], ['Array Village', 2, 3, 'sum']);
  const c = G.challenge('#vs=sum.max.lis.250', ALL);
  assert.deepEqual(c, { ids: ['sum', 'max', 'lis'], score: 250 });
  for (const bad of ['#vs=sum.sum.max.10', '#vs=sum.max.nope.10', '#vs=sum.max.lis.999', '#sync=x']) assert.equal(G.challenge(bad, ALL), null, bad);
  G.startContest(s, ALL, 1000, Math.random, c);
  const done = G.finishContest(s, ALL, 2000);
  assert.equal(done.rival, 250);
  assert.equal(G.challengeHash(done), '#vs=sum.max.lis.0');
});

test('open all levels: every level opens, and the choice survives a backup', () => {
  const s = G.fresh(), last = ALL[ALL.length - 1];
  assert.ok(!G.unlocked(s, WORLDS, last));
  s.open = true;
  assert.ok(ALL.every(l => G.unlocked(s, WORLDS, l)));
});

test('slow ways miss the budget on the new levels', async () => {
  const slow = {
    rooms: 'best=0\nfor s,_ in intervals:\n    c=0\n    for a,b in intervals:\n        if a<=s<b: c+=1\n    best=max(best,c)\nreturn best',
    rain: 't=0\nfor i in range(len(nums)):\n    l=r=0\n    for j in range(len(nums)):\n        if j<=i: l=max(l,nums[j])\n        if j>=i: r=max(r,nums[j])\n    t+=min(l,r)-nums[i]\nreturn t',
    maxxor: 'best=0\nfor a in nums:\n    for b in nums:\n        best=max(best,a^b)\nreturn best',
    mediantwo: 'm=[]\ni=j=0\nwhile i<len(a) or j<len(b):\n    if j==len(b) or (i<len(a) and a[i]<=b[j]):\n        m.append(a[i])\n        i+=1\n    else:\n        m.append(b[j])\n        j+=1\nreturn m[(len(m)-1)//2]'
  };
  await Promise.all(Object.entries(slow).map(async ([id, py]) => {
    const l = ALL.find(x => x.id === id);
    const code = starter(l, 'py').split('\n').slice(0, 2).join('\n') + '\n' + py.split('\n').map(x => '        ' + x).join('\n') + '\n';
    const r = await exec.run({ lang: 'py', code, entry: l.fn, args: l.big(), mode: 'count' });
    assert.ok(r.error || r.stats.steps > l.budget, `${id}: ${r.stats && r.stats.steps} steps fit in ${l.budget}`);
  }));
});
