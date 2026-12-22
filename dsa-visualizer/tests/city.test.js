const test = require('node:test'), assert = require('node:assert');
const { TOPICS, fromTags } = require('../js/city-games.js');
const { ALL } = require('../js/levels.js');

const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// the right idea for each puzzle: given the state, the next tap
const SOLVE = {
  hash: s => String(s.rooms.indexOf(s.want.find(n => !s.open.includes(s.rooms.indexOf(n))))),
  binary: s => String((s.lo + s.hi) >> 1),
  stack: s => String(s.left[s.left.length - 1]),
  queue: s => String(s.next),
  heap: s => s.waiting.reduce((a, b) => b.u > a.u ? b : a).n,
  list: (s) => {
    const [star] = s.goal, i = s.songs.indexOf(star);
    const plan = ['Start', star, star, s.songs[0], s.songs[i - 1], s.songs[i + 1]];
    s.step = s.step || 0;
    return plan[s.step++];
  },
  tree: s => { const mid = (s.lo + s.hi) >> 1; return s.want[0] === mid ? 'here' : s.want[0] < mid ? 'left' : 'right'; },
  graph: s => ['Cafe', 'Mall', 'Customer'][s.moves],
  window: (s, t) => t.recent(s).length < 3 ? 'allow' : 'block',
  dp: (s, t) => {
    const left = s.amounts[s.round] - s.paid.reduce((a, b) => a + b, 0);
    return String([4, 3, 1].find(c => c <= left && t.best(left - c) === t.best(left) - 1));
  }
};

test('every puzzle can be won within its limit, many times over', () => {
  assert.equal(TOPICS.length, 10);
  for (const t of TOPICS) for (let seed = 1; seed <= 200; seed++) {
    let s = t.init(seeded(seed * 7919));
    for (let i = 0; i < 60 && !s.won && !s.lost; i++) { t.view(s); s = t.tap(s, SOLVE[t.id](s, t)); }
    assert.ok(s.won && !s.lost, `${t.id} seed ${seed}`);
    t.view(s);
    assert.ok(t.uses.length === 3 && t.idea && t.mission, t.id);
    if (t.level) assert.ok(ALL.some(l => l.id === t.level), t.id);
  }
});

test('the careless way loses, and tags map to topics', () => {
  const by = id => TOPICS.find(t => t.id === id);
  let s = by('binary').init(() => .99);                    // the bug is in build 100
  for (let n = 1; !s.lost && !s.won; n++) s = by('binary').tap(s, String(n));
  assert.ok(s.lost);
  const stack = by('stack'), st = stack.init(seeded(5));
  assert.ok(stack.tap(st, String(st.left[0])).lost);       // closing the oldest first
  assert.deepEqual(fromTags(['Array', 'Hash Table', 'Binary Tree', 'Breadth-First Search']), ['hash', 'tree', 'graph']);
});
