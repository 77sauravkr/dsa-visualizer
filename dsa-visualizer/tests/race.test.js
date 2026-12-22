// The comparison screen: every approach that claims to be right is right, the advertised winner does the least work,
// and the deliberately wrong shortcuts really are caught.
const test = require('node:test');
const assert = require('node:assert');
const { RACES, measure, byId, forTopic } = require('../js/race-data.js');
const { ALL } = require('../js/levels.js');
const { TOPICS } = require('../js/city-games.js');

const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const WRONG = { parens: [0], coins: [0], shortest: [0], queue: [0] };
const WINNER = { twosum: 2, unique: 1, longest: 2, kadane: 2, bsearch: 2, parens: 2, greater: 1, stairs: 2, coins: 2, shortest: 2, queue: 2, heap: 2, list: 1, tree: 2 };

for (const race of RACES) {
  test(`race ${race.id}`, () => {
    for (let seed = 1; seed <= 5; seed++) {
      const r = measure(race, seeded(seed));
      const wrong = r.wrong.map((w, i) => (w ? i : -1)).filter(i => i >= 0);
      assert.deepStrictEqual(wrong, WRONG[race.id] || [], `wrong approaches, seed ${seed}`);
      assert.strictEqual(r.winner, WINNER[race.id], `winner, seed ${seed}`);
      r.demo.forEach(d => { assert.ok(!d.capped && d.frames.length === d.ops && d.ops > 0 && d.ops < 600); });
    }
    if (race.level) assert.ok(ALL.some(l => l.id === race.level && l.id === race.id));
  });
}
test('every DSA City topic has a race', () => {
  for (const t of TOPICS) assert.ok(byId(forTopic(t.id)), t.id);
});

// the Python shown for a level must solve that level, so "vs my code" compares like with like
test('Python approaches pass the level tests', t => {
  const { execFileSync } = require('node:child_process');
  try { execFileSync('python3', ['-c', '']); } catch (e) { return t.skip('no python3'); }
  const cases = RACES.filter(r => r.level).flatMap(r => {
    const l = ALL.find(x => x.id === r.level), wrong = WRONG[r.id] || [];
    return r.lanes.filter((x, i) => x.py && !wrong.includes(i)).map(x => ({ name: `${r.id}: ${x.name}`, py: x.py, fn: l.fn, tests: l.tests }));
  });
  const script = 'import json,sys\nbad=[]\nfor c in json.load(sys.stdin):\n    g={}\n    exec(c["py"],g)\n    for a,w in c["tests"]:\n        got=g[c["fn"]](*json.loads(json.dumps(a)))\n        if got!=w: bad.append([c["name"],a,got,w])\nprint(json.dumps(bad))';
  assert.deepStrictEqual(JSON.parse(execFileSync('python3', ['-I', '-c', script], { input: JSON.stringify(cases), timeout: 60000 })), []);
});
