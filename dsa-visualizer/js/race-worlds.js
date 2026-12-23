/* race-worlds.js — one comparison for each world in levels-more.js. Levels without their own comparison show their world's. */
(function (root) {
  'use strict';
  function extend({ RACES, lane, row, pairs, seq }) {
    const at = i => ({ [i]: 'now' });
    const race = (id, topic, title, make, input, when, lanes, demo, sizes) => RACES.push({ id, topic, level: id, title, demo, sizes, make, input, when, lanes });
    const fail = (name, uses, why, run, py) => Object.assign(lane(name, uses, run, py), { why });
    const mix = n => seq(n, i => (i * 7919 + 13) % (n * 3) + 1);

    // a small binary heap that reports every comparison; less(a, b) = a leaves first
    const heap = (less, tell) => {
      const h = [];
      const swap = (i, j) => { [h[i], h[j]] = [h[j], h[i]]; };
      return { h,
        push(x) { h.push(x); let i = h.length - 1; tell(`Put ${[].concat(x).join('@')} in the heap`, h); while (i && less(h[i], h[(i - 1) >> 1])) { swap(i, (i - 1) >> 1); i = (i - 1) >> 1; tell('Move it up', h); } },
        pop() { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; for (let i = 0; ;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && less(h[c + 1], h[c])) c++; tell('Move it down', h); if (!less(h[c], h[i])) break; swap(i, c); i = c; } } return top; } };
    };

    race('kthbig', 'heap', 'The kth biggest value', n => ({ nums: mix(n), k: 3 }), d => `nums = [${d.nums}], k = ${d.k}`,
      'k close to n, or you need all of them in order? Then sorting is just as good. One question only and speed matters? Quickselect.', [
        lane('Find the biggest k times', 'Array only', ({ nums, k }, step) => {
          const a = nums.slice(); let best = 0;
          for (let r = 0; r < k; r++) {
            best = 0;
            for (let i = 1; i < a.length; i++) { step(`Round ${r + 1}: is ${a[i]} bigger than ${a[best]}?`, () => [row('nums', a, at(i))], 0); if (a[i] > a[best]) best = i; }
            if (r < k - 1) a.splice(best, 1);
          }
          return a[best];
        }, 'def kthLargest(nums, k):\n    a = nums[:]\n    for _ in range(k - 1):\n        a.remove(max(a))\n    return max(a)\n'),
        lane('Sort everything', 'Sorted array', ({ nums, k }, step) => {
          const a = nums.slice().sort((x, y) => { step(`Compare ${x} and ${y}`, () => [row('nums', nums)], nums.length); return y - x; });
          step(`Position ${k} is ${a[k - 1]}`, () => [row('sorted', a, at(k - 1))], a.length);
          return a[k - 1];
        }, 'def kthLargest(nums, k):\n    return sorted(nums, reverse=True)[k - 1]\n'),
        lane('Keep only k in a heap', 'Min-heap of size k', ({ nums, k }, step) => {
          let i = 0;
          const q = heap((a, b) => a < b, (note, h) => step(note, () => [row('nums', nums, at(i)), row('heap', h, at(0))], k));
          for (; i < nums.length; i++) {
            if (q.h.length < k) q.push(nums[i]);
            else { step(`Is ${nums[i]} bigger than the smallest kept, ${q.h[0]}?`, () => [row('nums', nums, at(i)), row('heap', q.h, at(0))], k); if (nums[i] > q.h[0]) { q.pop(); q.push(nums[i]); } }
          }
          return q.h[0];
        }, 'import heapq\ndef kthLargest(nums, k):\n    h = []\n    for x in nums:\n        heapq.heappush(h, x)\n        if len(h) > k:\n            heapq.heappop(h)\n    return h[0]\n')
      ], 8, [10, 100, 1000]);

    race('queens', 'backtracking', 'Place the queens', n => ({ n }), d => `n = ${d.n}`,
      'Backtracking still explodes for a big board. If any one solution will do, a random start with repairs is far faster.', [
        lane('Fill the board, then check', 'Try every column per row', ({ n }, step) => {
          const c = []; let ways = 0;
          const go = r => {
            if (r === n) { const ok = c.every((x, i) => c.every((y, j) => i === j || (x !== y && Math.abs(x - y) !== Math.abs(i - j)))); step(ok ? 'All queens are safe' : 'Two queens attack each other', () => [row('column per row', c)], n); ways += +ok; return; }
            for (let x = 0; x < n; x++) { c[r] = x; go(r + 1); } c.length = r;
          };
          go(0); return ways;
        }, 'from itertools import product\ndef countQueens(n):\n    ok = lambda c: all(c[i] != c[j] and abs(c[i] - c[j]) != j - i for i in range(n) for j in range(i + 1, n))\n    return sum(1 for c in product(range(n), repeat=n) if ok(c))\n'),
        lane('Stop at the first clash', 'Backtracking with sets', ({ n }, step) => {
          const cols = new Set(), a = new Set(), b = new Set(), c = [];
          const go = r => {
            if (r === n) return 1;
            let t = 0;
            for (let x = 0; x < n; x++) {
              const bad = cols.has(x) || a.has(r - x) || b.has(r + x);
              step(`Row ${r}, column ${x}: ${bad ? 'attacked' : 'free'}`, () => [row('column per row', c.concat(x), at(r))], 3 * n);
              if (bad) continue;
              cols.add(x); a.add(r - x); b.add(r + x); c.push(x); t += go(r + 1); c.pop(); cols.delete(x); a.delete(r - x); b.delete(r + x);
            }
            return t;
          };
          return go(0);
        }, 'def countQueens(n):\n    def go(r, cols, a, b):\n        if r == n:\n            return 1\n        return sum(go(r + 1, cols | {x}, a | {r - x}, b | {r + x}) for x in range(n) if x not in cols and r - x not in a and r + x not in b)\n    return go(0, frozenset(), frozenset(), frozenset())\n'),
        fail('Check only the columns', 'Set of columns', 'Queens also attack along diagonals. This counts every arrangement with different columns.', ({ n }, step) => {
          const used = new Set();
          const go = r => { if (r === n) { step('Counted, but a diagonal was never checked', () => [row('columns', [...used])], n, true); return 1; } let t = 0; for (let x = 0; x < n; x++) if (!used.has(x)) { used.add(x); t += go(r + 1); used.delete(x); } return t; };
          return go(0);
        }, 'def countQueens(n):\n    t = 1\n    for i in range(2, n + 1):\n        t *= i\n    return t\n')
      ], 4, [4, 5, 6]);

    race('jump', 'greedy', 'Hop across the stalls', n => ({ nums: [3, 4, 1, 0].concat(seq(n - 4, i => n - 5 - i)) }), d => `nums = [${d.nums}]`,
      'You need the actual route, or each hop has a price? Then remember an answer per stall (DP) instead of one number.', [
        lane('Mark every stall you can reach', 'DP array', ({ nums: a }, step) => {
          const ok = a.map((_, i) => i === 0);
          for (let i = 0; i < a.length; i++) if (ok[i]) for (let j = i + 1; j <= Math.min(a.length - 1, i + a[i]); j++) { ok[j] = true; step(`From ${i} you reach ${j}`, () => [row('nums', a, at(i)), row('reach', ok.map(x => (x ? '✓' : '·')), at(j))], a.length); }
          return ok[a.length - 1];
        }, 'def canJump(nums):\n    ok = [False] * len(nums)\n    ok[0] = True\n    for i, x in enumerate(nums):\n        if ok[i]:\n            for j in range(i + 1, min(len(nums), i + x + 1)):\n                ok[j] = True\n    return ok[-1]\n'),
        fail('Always take the longest hop', 'One position', 'The longest hop can land on a stall that leads nowhere. Greedy must track the furthest reach, not one path.', ({ nums: a }, step) => {
          let i = 0;
          while (i < a.length - 1 && a[i]) { i = Math.min(a.length - 1, i + a[i]); step(a[i] ? `Land on ${i}` : `Land on ${i}, which has no hop at all: stuck`, () => [row('nums', a, at(i))], 1, a[i] === 0); }
          return i === a.length - 1;
        }, 'def canJump(nums):\n    i = 0\n    while i < len(nums) - 1 and nums[i]:\n        i = min(len(nums) - 1, i + nums[i])\n    return i == len(nums) - 1\n'),
        lane('Track the furthest reach', 'One variable', ({ nums: a }, step) => {
          let far = 0;
          for (let i = 0; i < a.length; i++) { step(i > far ? `Stall ${i} is out of reach` : `Furthest so far: ${Math.max(far, i + a[i])}`, () => [row('nums', a, at(i))], 1); if (i > far) return false; far = Math.max(far, i + a[i]); }
          return true;
        }, 'def canJump(nums):\n    far = 0\n    for i, x in enumerate(nums):\n        if i > far:\n            return False\n        far = max(far, i + x)\n    return True\n')
      ], 8, [10, 100, 400]);

    race('rooms', 'intervals', 'How many boats?', n => ({ intervals: seq(n, i => [i * 2, i * 2 + 5]) }), d => 'trips = ' + d.intervals.map(x => x.join('–')).join(', '),
      'You also need to know which boat each trip gets? The heap can carry the boat number; the sorted lists cannot.', [
        lane('Compare every pair', 'Array only', ({ intervals: v }, step) => {
          let best = 0;
          for (const [s] of v) { let c = 0; for (const [a, b] of v) { if (a <= s && s < b) c++; step(`At time ${s}: ${c} boats out`, () => [row('trips', v.map(x => x.join('–')))], 0); } best = Math.max(best, c); }
          return best;
        }, 'def minRooms(intervals):\n    return max(sum(1 for a, b in intervals if a <= s < b) for s, _ in intervals)\n'),
        lane('Heap of return times', 'Min-heap', ({ intervals }, step) => {
          const v = intervals.slice().sort((a, b) => { step('Sorting by start', () => [row('trips', intervals.map(x => x.join('–')))], 0); return a[0] - b[0]; });
          let i = 0;
          const q = heap((a, b) => a < b, (note, h) => step(note, () => [row('trips', v.map(x => x.join('–')), at(i)), row('back at', h, at(0))], h.length));
          for (; i < v.length; i++) { if (q.h.length && q.h[0] <= v[i][0]) q.pop(); q.push(v[i][1]); }
          return q.h.length;
        }, 'import heapq\ndef minRooms(intervals):\n    h = []\n    for s, e in sorted(intervals):\n        if h and h[0] <= s:\n            heapq.heappop(h)\n        heapq.heappush(h, e)\n    return len(h)\n'),
        lane('Two sorted lists', 'Starts and ends', ({ intervals: v }, step) => {
          const by = (k, name) => v.map(x => x[k]).sort((a, b) => { step(`Sorting the ${name}`, () => [row('trips', v.map(x => x.join('–')))], v.length * 2); return a - b; });
          const s = by(0, 'starts'), e = by(1, 'ends'); let j = 0, best = 0;
          for (let i = 0; i < s.length; i++) { if (e[j] <= s[i]) j++; best = Math.max(best, i - j + 1); step(`${i - j + 1} boats out at ${s[i]}`, () => [row('starts', s, at(i)), row('ends', e, at(j))], v.length * 2); }
          return best;
        }, 'def minRooms(intervals):\n    s = sorted(a for a, _ in intervals)\n    e = sorted(b for _, b in intervals)\n    j = best = 0\n    for i, x in enumerate(s):\n        if e[j] <= x:\n            j += 1\n        best = max(best, i - j + 1)\n    return best\n')
      ], 6, [10, 50, 200]);

    const names = n => seq(n, i => 'aaa' + seq(3, k => 'abcdefghij'[Math.floor(i / 10 ** k) % 10]).join(''));
    race('prefixes', 'trie', 'Search as you type', n => ({ words: names(n), queries: seq(n, i => names(n)[i].slice(0, 5)) }), d => `words = ${d.words.join(' ')}, asked = ${d.queries.join(' ')}`,
      'Only whole words are looked up, never beginnings? A hash set is simpler and uses far less memory.', [
        lane('Check every word', 'Array only', ({ words, queries }, step) => queries.map(q => words.filter(w => {
          for (let i = 0; i < q.length; i++) { step(`${w}: letter ${i + 1} for "${q}"`, () => [row(w, [...w], at(i))], 0); if (w[i] !== q[i]) return false; }
          return w.length >= q.length;
        }).length), 'def countPrefixes(words, queries):\n    return [sum(1 for w in words if w.startswith(q)) for q in queries]\n'),
        fail('Hash set of words', 'Set', 'A set only knows whole words. The beginning of a word is not in it.', ({ words, queries }, step) => {
          const set = new Set(words);
          return queries.map(q => { step(`Is "${q}" in the set? No, only whole words are`, () => [row('set', [...set].slice(0, 6))], set.size, true); return +set.has(q); });
        }, 'def countPrefixes(words, queries):\n    s = set(words)\n    return [int(q in s) for q in queries]\n'),
        lane('A tree of letters', 'Trie', ({ words, queries }, step) => {
          const top = { n: 0, kids: {} }; let nodes = 1;
          for (const w of words) { let t = top; [...w].forEach((c, i) => { if (!t.kids[c]) { t.kids[c] = { n: 0, kids: {} }; nodes++; } t = t.kids[c]; t.n++; step(`${w.slice(0, i + 1)}: ${t.n} word${t.n > 1 ? 's' : ''}`, () => [row(w, [...w], at(i))], nodes); }); }
          return queries.map(q => { let t = top; for (let i = 0; i < q.length && t; i++) { t = t.kids[q[i]]; step(`Walk to "${q.slice(0, i + 1)}"`, () => [row(q, [...q], at(i))], nodes); } return t ? t.n : 0; });
        }, 'def countPrefixes(words, queries):\n    top = [0, {}]\n    for w in words:\n        t = top\n        for c in w:\n            t = t[1].setdefault(c, [0, {}])\n            t[0] += 1\n    out = []\n    for q in queries:\n        t = top\n        for c in q:\n            t = t[1].get(c)\n            if t is None:\n                break\n        out.append(t[0] if t else 0)\n    return out\n')
      ], 4, [10, 40, 100]);

    race('extraroad', 'union-find', 'The road too many', n => ({ n, roads: seq(n - 1, i => [i, i + 1]).concat([[0, n - 1]]) }), d => `n = ${d.n}, roads = ${d.roads.map(r => r.join('-')).join(' ')}`,
      'Roads are also removed, or you need the route itself? Union-find cannot do that; walk the graph instead.', [
        lane('Walk the graph before each road', 'Neighbour list + stack', ({ n, roads }, step) => {
          const g = seq(n, () => []);
          for (const [a, b] of roads) {
            const seen = new Set([a]), todo = [a];
            while (todo.length) { const x = todo.pop(); step(`Road ${a}-${b}: can ${a} already reach ${x}?`, () => [row('seen', [...seen])], seen.size); for (const y of g[x]) if (!seen.has(y)) { seen.add(y); todo.push(y); } }
            if (seen.has(b)) return [a, b];
            g[a].push(b); g[b].push(a);
          }
          return [];
        }, 'def extraRoad(n, roads):\n    g = [[] for _ in range(n)]\n    for a, b in roads:\n        seen, todo = {a}, [a]\n        while todo:\n            for y in g[todo.pop()]:\n                if y not in seen:\n                    seen.add(y)\n                    todo.append(y)\n        if b in seen:\n            return [a, b]\n        g[a].append(b)\n        g[b].append(a)\n    return []\n'),
        fail('Both towns seen before', 'Set of towns', 'Two towns can both be known and still be in separate groups. You need to know whether they are in the SAME group.', ({ n, roads }, step) => {
          const seen = new Set(), turned = roads.slice(0, -1).filter((_, i) => i % 2 === 0).concat(roads.slice(0, -1).filter((_, i) => i % 2), roads.slice(-1));
          for (const [a, b] of turned) { const hit = seen.has(a) && seen.has(b); step(hit ? `${a} and ${b} are both known, so it blames this road` : `New road ${a}-${b}`, () => [row('seen', [...seen])], n, hit); if (hit) return [a, b]; seen.add(a); seen.add(b); }
          return [];
        }, 'def extraRoad(n, roads):\n    seen = set()\n    for a, b in roads:\n        if a in seen and b in seen:\n            return [a, b]\n        seen |= {a, b}\n    return []\n'),
        lane('Ask for the leaders', 'Union-find', ({ n, roads }, step) => {
          const p = seq(n, i => i), find = x => { while (p[x] !== x) { step(`Leader of ${x}? Follow to ${p[x]}`, () => [row('leader', p, at(x))], n); x = p[x] = p[p[x]]; } return x; };
          for (const [a, b] of roads) { const x = find(b), y = find(a); step(x === y ? `${a} and ${b} share leader ${x}: extra road` : `Join ${a} and ${b}`, () => [row('leader', p, { [a]: 'now', [b]: 'now' })], n); if (x === y) return [a, b]; p[x] = y; }
          return [];
        }, 'def extraRoad(n, roads):\n    p = list(range(n))\n    def find(x):\n        while p[x] != x:\n            p[x] = p[p[x]]\n            x = p[x]\n        return x\n    for a, b in roads:\n        x, y = find(b), find(a)\n        if x == y:\n            return [a, b]\n        p[x] = y\n    return []\n')
      ], 6, [10, 50, 200]);

    race('single', 'bits', 'The lonely guard', n => ({ nums: seq(n - 1 + n % 2, i => (i >> 1) + 1) }), d => `nums = [${d.nums}]`,
      'Numbers may appear three times, or an odd number of times? XOR no longer works; count them in a map.', [
        lane('Count every number', 'Hash map', ({ nums: a }, step) => {
          const m = new Map();
          a.forEach((x, i) => { m.set(x, (m.get(x) || 0) + 1); step(`${x} seen ${m.get(x)}×`, () => [row('nums', a, at(i)), pairs('count', m)], m.size); });
          for (const [k, v] of m) { step(`${k}: ${v}×`, () => [pairs('count', m)], m.size); if (v === 1) return k; }
        }, 'def single(nums):\n    c = {}\n    for x in nums:\n        c[x] = c.get(x, 0) + 1\n    return next(k for k, v in c.items() if v == 1)\n'),
        fail('Compare neighbours', 'Array only', 'This works only when equal numbers stand next to each other. Without sorting first it answers the first number that has a different neighbour.', ({ nums: a }, step) => {
          const b = a.slice(1).concat(a[0]);             // the same numbers, one place turned: pairs are no longer side by side
          for (let i = 0; i < b.length; i += 2) { const bad = b[i] !== b[i + 1]; step(`${b[i]} and ${b[i + 1]}`, () => [row('nums', b, at(i))], 0, bad); if (bad) return b[i]; }
        }),
        lane('XOR everything', 'One variable', ({ nums: a }, step) => { let x = 0; a.forEach((v, i) => { x ^= v; step(`x = ${x}`, () => [row('nums', a, at(i))], 1); }); return x; },
          'def single(nums):\n    x = 0\n    for v in nums:\n        x ^= v\n    return x\n')
      ], 7, [11, 101, 1001]);

    race('lcs', 'grid dp', 'Two diaries: the longest common part', n => ({ a: 'z' + seq(n - 1, i => 'abcd'[i % 4]).join(''), b: seq(n - 1, i => 'badc'[i % 4]).join('') + 'z' }), d => `a = "${d.a}", b = "${d.b}"`,
      'You need the letters themselves and not only the length? Keep the full table so you can walk back through it.', [
        lane('Try every choice', 'Recursion only', ({ a, b }, step) => {
          const go = (i, j) => { if (!i || !j) return 0; step(`First ${i} of a, first ${j} of b`, () => [row('a', [...a], at(i - 1)), row('b', [...b], at(j - 1))], i + j); return a[i - 1] === b[j - 1] ? go(i - 1, j - 1) + 1 : Math.max(go(i - 1, j), go(i, j - 1)); };
          return go(a.length, b.length);
        }, 'def commonLength(a, b):\n    if not a or not b:\n        return 0\n    if a[-1] == b[-1]:\n        return commonLength(a[:-1], b[:-1]) + 1\n    return max(commonLength(a[:-1], b), commonLength(a, b[:-1]))\n'),
        fail('Match letters from the left', 'Two pointers', 'Taking the first match at once can skip many later letters. You have to compare both choices.', ({ a, b }, step) => {
          let j = 0, c = 0;
          for (let i = 0; i < a.length && j < b.length; i++) { const k = b.indexOf(a[i], j); step(k < 0 ? `No "${a[i]}" left` : `Match "${a[i]}" and skip ${k - j} letters of b`, () => [row('a', [...a], at(i)), row('b', [...b], at(k))], 1, k > j); if (k >= 0) { c++; j = k + 1; } }
          return c;
        }, 'def commonLength(a, b):\n    j = c = 0\n    for x in a:\n        k = b.find(x, j)\n        if k >= 0:\n            c += 1\n            j = k + 1\n    return c\n'),
        lane('Fill a table, two rows', 'Array, reused', ({ a, b }, step) => {
          let old = new Array(b.length + 1).fill(0);
          for (let i = 1; i <= a.length; i++) { const now = [0]; for (let j = 1; j <= b.length; j++) { now[j] = a[i - 1] === b[j - 1] ? old[j - 1] + 1 : Math.max(old[j], now[j - 1]); step(`"${a[i - 1]}" against "${b[j - 1]}": ${now[j]}`, () => [row('row above', old), row('this row', now, at(j))], 2 * b.length); } old = now; }
          return old[b.length];
        }, 'def commonLength(a, b):\n    old = [0] * (len(b) + 1)\n    for x in a:\n        now = [0]\n        for j, y in enumerate(b):\n            now.append(old[j] + 1 if x == y else max(old[j + 1], now[j]))\n        old = now\n    return old[-1]\n')
      ], 5, [6, 8, 10]);

    race('cancourse', 'topological order', 'Can it be built?', n => ({ n, needs: seq(n - 1, i => [i, i + 1]).concat([[n - 1, 0]]).slice(0, n - 1) }), d => `n = ${d.n}, a needs b: ${d.needs.map(x => x.join('←')).join(' ')}`,
      'You want to show the loop to the user? Depth-first search has the path in its hands when it finds one.', [
        lane('Scan the list again and again', 'Array only', ({ n, needs }, step) => {
          const built = new Set();
          for (let more = true; more;) { more = false; for (let t = 0; t < n; t++) { if (built.has(t)) continue; let ok = true; for (const [a, b] of needs) { step(`Tower ${t}: look at ${a}←${b}`, () => [row('built', [...built])], n); if (a === t && !built.has(b)) { ok = false; break; } } if (ok) { built.add(t); more = true; } } }
          return built.size === n;
        }, 'def canBuild(n, needs):\n    built = set()\n    more = True\n    while more:\n        more = False\n        for t in range(n):\n            if t not in built and all(b in built for a, b in needs if a == t):\n                built.add(t)\n                more = True\n    return len(built) == n\n'),
        fail('Towers that need nothing first', 'Build in number order', 'A tower with a smaller number can need one with a bigger number, so counting upwards gets stuck.', ({ n, needs }, step) => {
          const built = new Set();
          for (let t = 0; t < n; t++) { const miss = needs.find(([a, b]) => a === t && !built.has(b)); step(miss ? `Tower ${t} still needs ${miss[1]}: gives up` : `Build ${t}`, () => [row('built', [...built])], n, !!miss); if (miss) return false; built.add(t); }
          return true;
        }, 'def canBuild(n, needs):\n    return all(b < a for a, b in needs)\n'),
        lane('Count what is still missing', 'Counters + queue', ({ n, needs }, step) => {
          const g = seq(n, () => []), left = new Array(n).fill(0);
          for (const [a, b] of needs) { g[b].push(a); left[a]++; step(`Tower ${a} needs one more`, () => [row('still needs', left, at(a))], 2 * n); }
          const q = seq(n, i => i).filter(i => !left[i]);
          for (const b of q) { step(`Build ${b}`, () => [row('still needs', left, at(b)), row('queue', q)], 2 * n); for (const a of g[b]) if (!--left[a]) q.push(a); }
          return q.length === n;
        }, 'def canBuild(n, needs):\n    g = [[] for _ in range(n)]\n    left = [0] * n\n    for a, b in needs:\n        g[b].append(a)\n        left[a] += 1\n    q = [i for i in range(n) if left[i] == 0]\n    for b in q:\n        for a in g[b]:\n            left[a] -= 1\n            if left[a] == 0:\n                q.append(a)\n    return len(q) == n\n')
      ], 5, [10, 30, 60]);

    race('dijkstra', 'weighted graph', 'The beacon signal', n => ({ n, roads: seq(n - 1, i => [n - 2 - i, n - 1 - i, 1]).concat(seq(n - 2, i => [i, i + 2, 5])), src: 0 }), d => `n = ${d.n}, roads (a→b:time) = ${d.roads.map(r => `${r[0]}→${r[1]}:${r[2]}`).join(' ')}, from ${d.src}`,
      'All roads take the same time? A plain queue is enough. Some prices are negative? Only the "improve every road" way is right.', [
        fail('Fewest roads first', 'Queue (BFS)', 'The route with the fewest roads is not always the fastest: here two short roads beat one long road.', ({ n, roads, src }, step) => {
          const d = new Array(n).fill(null), q = [src]; d[src] = 0;
          for (const x of q) for (const [a, b, w] of roads) if (a === x && d[b] === null) { d[b] = d[x] + w; q.push(b); step(`Town ${b} at time ${d[b]}, never corrected`, () => [row('time', d.map(v => (v === null ? '?' : v)), at(b))], n, w === 5); }
          return Math.max(...d);
        }, 'def signalTime(n, roads, src):\n    d = {src: 0}\n    q = [src]\n    for x in q:\n        for a, b, w in roads:\n            if a == x and b not in d:\n                d[b] = d[x] + w\n                q.append(b)\n    return max(d.values()) if len(d) == n else -1\n'),
        lane('Improve every road, many rounds', 'Bellman-Ford', ({ n, roads, src }, step) => {
          const d = new Array(n).fill(Infinity); d[src] = 0;
          for (let r = 1, more = true; more && r <= n; r++) { more = false; for (const [a, b, w] of roads) { step(`Round ${r}: road ${a}→${b}`, () => [row('time', d.map(v => (v === Infinity ? '?' : v)), at(b))], n); if (d[a] + w < d[b]) { d[b] = d[a] + w; more = true; } } }
          return Math.max(...d);
        }, 'def signalTime(n, roads, src):\n    INF = float("inf")\n    d = [INF] * n\n    d[src] = 0\n    for _ in range(n):\n        for a, b, w in roads:\n            d[b] = min(d[b], d[a] + w)\n    return -1 if max(d) == INF else max(d)\n'),
        lane('Nearest town next', 'Dijkstra with a heap', ({ n, roads, src }, step) => {
          const g = seq(n, () => []), d = new Array(n).fill(Infinity); d[src] = 0;
          roads.forEach(([a, b, w]) => g[a].push([b, w]));
          const show = h => () => [row('time', d.map(v => (v === Infinity ? '?' : v))), row('heap (time@town)', h.map(x => x.join('@')), at(0))];
          const q = heap((x, y) => x[0] < y[0], (note, h) => step(note, show(h), n + h.length));
          q.push([0, src]);
          while (q.h.length) { const [t, x] = q.pop(); step(`Town ${x} at time ${t}`, show(q.h), n); if (t > d[x]) continue; for (const [y, w] of g[x]) { step(`Road to ${y}: ${t + w}`, show(q.h), n); if (t + w < d[y]) { d[y] = t + w; q.push([t + w, y]); } } }
          return Math.max(...d);
        }, 'import heapq\ndef signalTime(n, roads, src):\n    g = [[] for _ in range(n)]\n    for a, b, w in roads:\n        g[a].append((b, w))\n    INF = float("inf")\n    d = [INF] * n\n    d[src] = 0\n    h = [(0, src)]\n    while h:\n        t, x = heapq.heappop(h)\n        if t > d[x]:\n            continue\n        for y, w in g[x]:\n            if t + w < d[y]:\n                d[y] = t + w\n                heapq.heappush(h, (t + w, y))\n    return -1 if max(d) == INF else max(d)\n')
      ], 5, [10, 30, 80]);

    race('rain', 'two pointers', 'Water on the walls', n => ({ nums: seq(n, i => [4, 1, 3, 0, 5, 2][i % 6]) }), d => `walls = [${d.nums}]`,
      'The walls arrive one at a time and cannot be read from the end? Then a stack does it in a single pass.', [
        lane('Look both ways from every wall', 'Array only', ({ nums: a }, step) => {
          let t = 0;
          a.forEach((h, i) => { let l = 0, r = 0; for (let j = 0; j < a.length; j++) { step(`Wall ${i}: look at wall ${j}`, () => [row('walls', a, { [i]: 'now', [j]: 'now' })], 0); if (j <= i) l = Math.max(l, a[j]); if (j >= i) r = Math.max(r, a[j]); } t += Math.min(l, r) - h; });
          return t;
        }, 'def trapWater(nums):\n    return sum(min(max(nums[:i + 1]), max(nums[i:])) - h for i, h in enumerate(nums))\n'),
        lane('Remember the highest on each side', 'Two extra arrays', ({ nums: a }, step) => {
          const l = [], r = []; let t = 0;
          for (let i = 0; i < a.length; i++) { l[i] = Math.max(i ? l[i - 1] : 0, a[i]); step(`Highest up to ${i}: ${l[i]}`, () => [row('walls', a, at(i)), row('left', l)], 2 * a.length); }
          for (let i = a.length - 1; i >= 0; i--) { r[i] = Math.max(i < a.length - 1 ? r[i + 1] : 0, a[i]); t += Math.min(l[i], r[i]) - a[i]; step(`Water so far: ${t}`, () => [row('walls', a, at(i)), row('left', l), row('right', [...r].map(x => x || '·'))], 2 * a.length); }
          return t;
        }, 'def trapWater(nums):\n    left, best = [], 0\n    for h in nums:\n        best = max(best, h)\n        left.append(best)\n    t = best = 0\n    for i in range(len(nums) - 1, -1, -1):\n        best = max(best, nums[i])\n        t += min(left[i], best) - nums[i]\n    return t\n'),
        lane('Close in from both ends', 'Two pointers', ({ nums: a }, step) => {
          let l = 0, r = a.length - 1, bl = 0, br = 0, t = 0;
          while (l <= r) { const left = bl <= br, i = left ? l++ : r--; if (left) { bl = Math.max(bl, a[i]); t += bl - a[i]; } else { br = Math.max(br, a[i]); t += br - a[i]; } step(`Wall ${i} is decided, water ${t}`, () => [row('walls', a, at(i))], 2); }
          return t;
        }, 'def trapWater(nums):\n    l, r = 0, len(nums) - 1\n    bl = br = t = 0\n    while l <= r:\n        if bl <= br:\n            bl = max(bl, nums[l])\n            t += bl - nums[l]\n            l += 1\n        else:\n            br = max(br, nums[r])\n            t += br - nums[r]\n            r -= 1\n    return t\n')
      ], 8, [12, 102, 402]);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = extend;
  else extend(root.DSARaceData);
})(this);
