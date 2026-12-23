// The comparison screen: every approach that claims to be right is right, the advertised winner does the least work,
// and the deliberately wrong shortcuts really are caught.
const test = require('node:test');
const assert = require('node:assert');
const { RACES, measure, byId, forLevel, forTopic } = require('../js/race-data.js');
const { ALL } = require('../js/levels.js');
const { TOPICS } = require('../js/city-games.js');

const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// an approach carries `why` exactly when it gives a wrong answer
const WRONG = Object.fromEntries(RACES.map(r => [r.id, r.lanes.map((l, i) => (l.why ? i : -1)).filter(i => i >= 0)]));
const WINNER = { twosum: 2, unique: 1, longest: 2, kadane: 2, bsearch: 2, parens: 2, greater: 1, stairs: 2, coins: 2, shortest: 2, queue: 2, heap: 2, list: 1, tree: 2, sum: 0, max: 0, reverse: 0, palin: 0, insert: 2, count: 2, rotated: 2, temps: 2, histogram: 2, robber: 3, lis: 3, listsum: 0, revlist: 2, middle: 2, merge: 2, depth: 0, treesum: 0, leaves: 0, isbst: 2, degree: 2, haspath: 2, islands: 0, kthbig: 2, queens: 1, jump: 2, rooms: 1, prefixes: 2, extraroad: 2, single: 2, lcs: 2, cancourse: 2, dijkstra: 2, rain: 2 };

for (const race of RACES) {
  test(`race ${race.id}`, () => {
    for (let seed = 1; seed <= 5; seed++) {
      const r = measure(race, seeded(seed));
      const wrong = r.wrong.map((w, i) => (w ? i : -1)).filter(i => i >= 0);
      assert.deepStrictEqual(wrong, WRONG[race.id] || [], `wrong approaches, seed ${seed}`);
      assert.strictEqual(r.winner, WINNER[race.id], `winner, seed ${seed}`);
      // and it must already fail on the small input you watch, with the mistake marked
      for (const i of wrong) { assert.notDeepStrictEqual(r.demo[i].answer, r.demo[r.ref].answer, `${race.lanes[i].name} is right on the demo`); }
      race.lanes.forEach((l, i) => { if (l.why && !['parens', 'coins', 'shortest', 'queue'].includes(race.id)) assert.ok(r.demo[i].frames.some(f => f.bad), `${l.name} marks no step`); });
      r.demo.forEach(d => { assert.ok(!d.capped && d.frames.length === d.ops && d.ops > 0 && d.ops < 600); });
    }
    if (race.level) assert.ok(ALL.some(l => l.id === race.level && l.id === race.id));
  });
}
test('every level has a comparison', () => {
  for (const l of ALL) assert.ok(byId(forLevel(l)), l.id);
});
test('every DSA City topic has a race', () => {
  for (const t of TOPICS) assert.ok(byId(forTopic(t.id)), t.id);
});

// the Python shown for a level must solve that level, so "vs my code" compares like with like
test('Python approaches pass the level tests', t => {
  const { execFileSync } = require('node:child_process');
  try { execFileSync('python3', ['-c', '']); } catch (e) { return t.skip('no python3'); }
  const cases = RACES.filter(r => r.level).flatMap(r => {
    const l = ALL.find(x => x.id === r.level), wrong = WRONG[r.id] || [];
    return r.lanes.filter((x, i) => x.py && !wrong.includes(i)).map(x => ({ name: `${r.id}: ${x.name}`, py: x.py, fn: l.fn, tests: l.tests, types: l.params.map(p => p[1]) }));
  });
  const script = 'import json,sys\nclass N:\n    def __init__(s,v): s.val=v; s.next=None\ndef chain(a):\n    h=None\n    for v in reversed(a): n=N(v); n.next=h; h=n\n    return h\nbad=[]\nfor c in json.load(sys.stdin):\n    g={}\n    exec(c["py"],g)\n    for a,w in c["tests"]:\n        got=g[c["fn"]](*[chain(v) if t=="list" else v for t,v in zip(c["types"],json.loads(json.dumps(a)))])\n        if got!=w: bad.append([c["name"],a,got,w])\nprint(json.dumps(bad))';
  assert.deepStrictEqual(JSON.parse(execFileSync('python3', ['-I', '-c', script], { input: JSON.stringify(cases), timeout: 60000 })), []);
});
