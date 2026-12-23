/* race-data.js — the same problem solved with different data structures, counting every look and write.
   Pure: no DOM, tested in tests/race.test.js. step(note, draw, extraCells) is one unit of work. */
(function (root) {
  'use strict';
  const CAP = 200000;
  const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // one line of the picture: values with some positions highlighted
  const row = (label, values, marks = {}) => ({ label, cells: values.map((v, i) => ({ v: String(v), c: marks[i] || '' })) });
  const pairs = (label, map) => ({ label, cells: [...map].map(([k, v]) => ({ v: `${k}→${v}`, c: '' })) });
  const lane = (name, uses, run, py) => ({ name, uses, run, py });

  const RACES = [
    {
      id: 'twosum', topic: 'hash', level: 'twosum', title: 'Twin Keys: two numbers that add up', demo: 8, sizes: [10, 100, 1000],
      make(n, rnd) { const nums = shuffle(seq(n - 2, i => (i + 1) * 10), rnd).concat([3, 4]); return { nums, target: 7 }; },
      input: d => `nums = [${d.nums}], target = ${d.target}`,
      when: 'No spare memory allowed, or the array already sorted? Two pointers is then the better choice.',
      lanes: [
        lane('Check every pair', 'Array only', ({ nums, target }, step) => {
          for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) {
            step(`Does ${nums[i]} + ${nums[j]} make ${target}?`, () => [row('nums', nums, { [i]: 'now', [j]: 'now' })], 0);
            if (nums[i] + nums[j] === target) return [i, j];
          }
          return [];
        }, 'def twoSum(nums, target):\n    for i in range(len(nums)):\n        for j in range(i + 1, len(nums)):\n            if nums[i] + nums[j] == target:\n                return [i, j]\n    return []\n'),
        lane('Sort, then two pointers', 'Sorted array', ({ nums, target }, step) => {
          const n = nums.length;
          const a = nums.map((v, i) => [v, i]).sort((x, y) => { step(`Sorting: compare ${x[0]} and ${y[0]}`, () => [row('nums', nums)], n); return x[0] - y[0]; });
          let l = 0, r = n - 1;
          while (l < r) {
            const s = a[l][0] + a[r][0];
            step(`${a[l][0]} + ${a[r][0]} = ${s}`, () => [row('sorted', a.map(x => x[0]), { [l]: 'now', [r]: 'now' })], n);
            if (s === target) return [a[l][1], a[r][1]].sort((x, y) => x - y);
            if (s < target) l++; else r--;
          }
          return [];
        }, 'def twoSum(nums, target):\n    a = sorted((v, i) for i, v in enumerate(nums))\n    l, r = 0, len(a) - 1\n    while l < r:\n        s = a[l][0] + a[r][0]\n        if s == target:\n            return sorted([a[l][1], a[r][1]])\n        if s < target:\n            l += 1\n        else:\n            r -= 1\n    return []\n'),
        lane('Remember in a hash map', 'Hash map', ({ nums, target }, step) => {
          const seen = new Map();
          for (let i = 0; i < nums.length; i++) {
            const need = target - nums[i];
            step(`Seen ${need} already?`, () => [row('nums', nums, { [i]: 'now' }), pairs('seen', seen)], seen.size);
            if (seen.has(need)) return [seen.get(need), i];
            seen.set(nums[i], i);
          }
          return [];
        }, 'def twoSum(nums, target):\n    seen = {}\n    for i, x in enumerate(nums):\n        if target - x in seen:\n            return [seen[target - x], i]\n        seen[x] = i\n    return []\n')
      ]
    },
    {
      id: 'unique', topic: 'hash', level: 'unique', title: 'The Lone Owl: first letter that appears once', demo: 9, sizes: [11, 101, 1001],
      make(n) { const k = Math.floor((n - 1) / 2), half = seq(k, i => String.fromCodePoint(0x100 + i)); if (k <= 26) half.forEach((_, i) => { half[i] = 'abcdefghijklmnopqrstuvwxyz'[i]; }); return { s: half.join('') + half.join('') + '!' }; },
      input: d => `s = "${d.s}"`,
      when: 'With only 26 possible letters, an array of 26 counters does the same job as the hash map.',
      lanes: [
        lane('Look for a twin each time', 'String only', ({ s }, step) => {
          for (let i = 0; i < s.length; i++) {
            let twin = false;
            for (let j = 0; j < s.length && !twin; j++) {
              step(`Is "${s[j]}" a twin of "${s[i]}"?`, () => [row('s', [...s], { [i]: 'now', [j]: 'look' })], 0);
              if (i !== j && s[i] === s[j]) twin = true;
            }
            if (!twin) return i;
          }
          return -1;
        }, 'def firstUnique(s):\n    for i in range(len(s)):\n        if all(i == j or s[i] != s[j] for j in range(len(s))):\n            return i\n    return -1\n'),
        lane('Count first, then check', 'Hash map', ({ s }, step) => {
          const count = new Map();
          [...s].forEach((c, i) => { count.set(c, (count.get(c) || 0) + 1); step(`Count "${c}"`, () => [row('s', [...s], { [i]: 'now' }), pairs('count', count)], count.size); });
          for (let i = 0; i < s.length; i++) {
            step(`Is the count of "${s[i]}" 1?`, () => [row('s', [...s], { [i]: 'now' }), pairs('count', count)], count.size);
            if (count.get(s[i]) === 1) return i;
          }
          return -1;
        }, 'def firstUnique(s):\n    count = {}\n    for c in s:\n        count[c] = count.get(c, 0) + 1\n    for i, c in enumerate(s):\n        if count[c] == 1:\n            return i\n    return -1\n')
      ]
    },
    {
      id: 'longest', topic: 'window', level: 'longest', title: 'Vine Without Knots: longest run with no repeat', demo: 10, sizes: [10, 100, 1000],
      make(n) { const k = Math.ceil(n / 2); return { s: seq(n, i => (k <= 26 ? 'abcdefghijklmnopqrstuvwxyz'[i % k] : String.fromCodePoint(0x100 + (i % k)))).join('') }; },
      input: d => `s = "${d.s}"`,
      when: 'The set version is easier to write and fine in practice; the map version saves the walking of the left edge.',
      lanes: [
        lane('Restart from every letter', 'Set, rebuilt each time', ({ s }, step) => {
          let best = 0;
          for (let i = 0; i < s.length; i++) {
            const seen = new Set();
            for (let j = i; j < s.length; j++) {
              step(`Start ${i}: add "${s[j]}"`, () => [row('s', [...s], { [i]: 'look', [j]: 'now' }), row('set', [...seen])], seen.size);
              if (seen.has(s[j])) break;
              seen.add(s[j]); best = Math.max(best, seen.size);
            }
          }
          return best;
        }, 'def longestUnique(s):\n    best = 0\n    for i in range(len(s)):\n        seen = set()\n        for c in s[i:]:\n            if c in seen:\n                break\n            seen.add(c)\n        best = max(best, len(seen))\n    return best\n'),
        lane('Sliding window', 'Set + two edges', ({ s }, step) => {
          const seen = new Set(); let l = 0, best = 0;
          const pic = r => () => [row('s', [...s], Object.fromEntries(seq(r - l + 1, k => [l + k, k === r - l ? 'now' : 'good']))), row('set', [...seen])];
          for (let r = 0; r < s.length; r++) {
            while (seen.has(s[r])) { step(`"${s[r]}" repeats: drop "${s[l]}" on the left`, pic(r), seen.size); seen.delete(s[l++]); }
            seen.add(s[r]); best = Math.max(best, seen.size);
            step(`Take "${s[r]}" into the window`, pic(r), seen.size);
          }
          return best;
        }, 'def longestUnique(s):\n    seen = set()\n    left = best = 0\n    for r, c in enumerate(s):\n        while c in seen:\n            seen.remove(s[left])\n            left += 1\n        seen.add(c)\n        best = max(best, r - left + 1)\n    return best\n'),
        lane('Window that jumps', 'Hash map of last positions', ({ s }, step) => {
          const last = new Map(); let l = 0, best = 0;
          for (let r = 0; r < s.length; r++) {
            if (last.has(s[r]) && last.get(s[r]) >= l) l = last.get(s[r]) + 1;
            last.set(s[r], r); best = Math.max(best, r - l + 1);
            step(`Take "${s[r]}", left edge is ${l}`, () => [row('s', [...s], Object.fromEntries(seq(r - l + 1, k => [l + k, k === r - l ? 'now' : 'good']))), pairs('last', last)], last.size);
          }
          return best;
        }, 'def longestUnique(s):\n    last = {}\n    left = best = 0\n    for r, c in enumerate(s):\n        if c in last and last[c] >= left:\n            left = last[c] + 1\n        last[c] = r\n        best = max(best, r - left + 1)\n    return best\n')
      ]
    },
    {
      id: 'kadane', topic: 'dp', level: 'kadane', title: 'Treasure Streak: biggest sum in a row', demo: 7, sizes: [10, 50, 500],
      // 4, -9, 4 up front: two good chests that must not be taken together
      make(n, rnd) { return { nums: [4, -9, 4].concat(seq(n - 3, () => Math.floor(rnd() * 13) - 6)) }; },
      input: d => `nums = [${d.nums}]`,
      when: 'Nothing beats Kadane here: it is the fastest and uses no extra memory.',
      lanes: [
        lane('Add up every stretch', 'Array only', ({ nums }, step) => {
          let best = nums[0];
          for (let i = 0; i < nums.length; i++) for (let j = i; j < nums.length; j++) {
            let sum = 0;
            for (let k = i; k <= j; k++) { sum += nums[k]; step(`Stretch ${i}..${j}: sum is ${sum}`, () => [row('nums', nums, { [i]: 'look', [j]: 'look', [k]: 'now' })], 0); }
            best = Math.max(best, sum);
          }
          return best;
        }, 'def maxSubArray(nums):\n    best = nums[0]\n    for i in range(len(nums)):\n        for j in range(i, len(nums)):\n            best = max(best, sum(nums[i:j + 1]))\n    return best\n'),
        lane('Keep a running sum', 'Array only', ({ nums }, step) => {
          let best = nums[0];
          for (let i = 0; i < nums.length; i++) {
            let sum = 0;
            for (let j = i; j < nums.length; j++) { sum += nums[j]; best = Math.max(best, sum); step(`From ${i}: sum ${sum}, best ${best}`, () => [row('nums', nums, { [i]: 'look', [j]: 'now' })], 0); }
          }
          return best;
        }, 'def maxSubArray(nums):\n    best = nums[0]\n    for i in range(len(nums)):\n        s = 0\n        for x in nums[i:]:\n            s += x\n            best = max(best, s)\n    return best\n'),
        lane("Kadane's idea", 'Two numbers (tiny DP)', ({ nums }, step) => {
          let cur = nums[0], best = nums[0];
          step(`Start with ${cur}`, () => [row('nums', nums, { 0: 'now' })], 2);
          for (let i = 1; i < nums.length; i++) {
            cur = Math.max(nums[i], cur + nums[i]); best = Math.max(best, cur);
            step(`Best ending here ${cur}, best anywhere ${best}`, () => [row('nums', nums, { [i]: 'now' })], 2);
          }
          return best;
        }, 'def maxSubArray(nums):\n    best = cur = nums[0]\n    for x in nums[1:]:\n        cur = max(x, cur + x)\n        best = max(best, cur)\n    return best\n')
      ]
    },
    {
      id: 'bsearch', topic: 'binary', level: 'bsearch', title: 'Lantern Halving: find a number in a sorted array', demo: 15, sizes: [15, 100, 1000],
      make(n) { const nums = seq(n, i => 2 * i + 1); return { nums, target: nums[n - 2] }; },
      input: d => `nums = [${d.nums}], target = ${d.target}`,
      when: 'Searching the same data thousands of times? Building a hash map once then pays for itself. For one search, or "where would it go?", binary search wins.',
      lanes: [
        lane('Walk from the start', 'Array only', ({ nums, target }, step) => {
          for (let i = 0; i < nums.length; i++) { step(`Is it ${nums[i]}?`, () => [row('nums', nums, { [i]: 'now' })], 0); if (nums[i] === target) return i; }
          return -1;
        }, 'def search(nums, target):\n    for i, x in enumerate(nums):\n        if x == target:\n            return i\n    return -1\n'),
        lane('Build a hash map, then ask', 'Hash map', ({ nums, target }, step) => {
          const at = new Map();
          nums.forEach((v, i) => { at.set(v, i); step(`Store ${v}`, () => [row('nums', nums, { [i]: 'now' }), pairs('map', at)], at.size); });
          step(`Ask for ${target}`, () => [pairs('map', at)], at.size);
          return at.has(target) ? at.get(target) : -1;
        }, 'def search(nums, target):\n    at = {v: i for i, v in enumerate(nums)}\n    return at.get(target, -1)\n'),
        lane('Halve the range', 'Sorted array', ({ nums, target }, step) => {
          let l = 0, r = nums.length - 1;
          while (l <= r) {
            const m = (l + r) >> 1;
            step(`Middle is ${nums[m]}`, () => [row('nums', nums, Object.fromEntries(seq(nums.length, i => [i, i === m ? 'now' : i < l || i > r ? 'off' : ''])))], 0);
            if (nums[m] === target) return m;
            if (nums[m] < target) l = m + 1; else r = m - 1;
          }
          return -1;
        }, 'def search(nums, target):\n    l, r = 0, len(nums) - 1\n    while l <= r:\n        m = (l + r) // 2\n        if nums[m] == target:\n            return m\n        if nums[m] < target:\n            l = m + 1\n        else:\n            r = m - 1\n    return -1\n')
      ]
    },
    {
      id: 'parens', topic: 'stack', level: 'parens', title: 'Locked Doors: are the brackets closed correctly?', demo: 8, sizes: [8, 100, 1000],
      make(n) { const k = Math.max(0, (n - 4) >> 1); return { s: '('.repeat(k) + '([)]' + ')'.repeat(k) }; },
      input: d => `s = "${d.s}"`,
      when: 'With only one kind of bracket a counter is enough. As soon as there are two kinds, you need the order, so you need a stack.',
      lanes: [
        lane('Count opens and closes', 'One counter', ({ s }, step) => {
          let open = 0;
          for (let i = 0; i < s.length; i++) {
            open += '([{'.includes(s[i]) ? 1 : -1;
            step(`Open doors: ${open}`, () => [row('s', [...s], { [i]: 'now' })], 1);
            if (open < 0) return false;
          }
          return open === 0;
        }, 'def isValid(s):\n    open_ = 0\n    for c in s:\n        open_ += 1 if c in "([{" else -1\n        if open_ < 0:\n            return False\n    return open_ == 0\n'),
        lane('Delete pairs until nothing changes', 'String only', ({ s }, step) => {
          let a = [...s], changed = true;
          while (changed) {
            changed = false;
            for (let i = 0; i < a.length - 1; i++) {
              const pair = a[i] + a[i + 1];
              step(`Is "${pair}" a pair?`, () => [row('s', a, { [i]: 'now', [i + 1]: 'now' })], a.length);
              if (pair === '()' || pair === '[]' || pair === '{}') { a.splice(i, 2); changed = true; break; }
            }
          }
          return a.length === 0;
        }, 'def isValid(s):\n    while "()" in s or "[]" in s or "{}" in s:\n        s = s.replace("()", "").replace("[]", "").replace("{}", "")\n    return s == ""\n'),
        lane('Push openers, match closers', 'Stack', ({ s }, step) => {
          const st = [], need = { ')': '(', ']': '[', '}': '{' };
          for (let i = 0; i < s.length; i++) {
            step(need[s[i]] ? `"${s[i]}" must match the top` : `Push "${s[i]}"`, () => [row('s', [...s], { [i]: 'now' }), row('stack', st)], st.length);
            if (!need[s[i]]) st.push(s[i]);
            else if (st.pop() !== need[s[i]]) return false;
          }
          return st.length === 0;
        }, 'def isValid(s):\n    st = []\n    need = {")": "(", "]": "[", "}": "{"}\n    for c in s:\n        if c not in need:\n            st.append(c)\n        elif not st or st.pop() != need[c]:\n            return False\n    return not st\n')
      ]
    },
    {
      id: 'greater', topic: 'stack', level: 'greater', title: 'Taller Ahead: next greater value for each', demo: 8, sizes: [10, 100, 1000],
      make(n) { return { nums: seq(n - 1, i => n - i).concat([n + 1]) }; },
      input: d => `nums = [${d.nums}]`,
      when: 'For a handful of values the two loops are fine and easier to read.',
      lanes: [
        lane('Look ahead from each', 'Array only', ({ nums }, step) => {
          return nums.map((x, i) => {
            for (let j = i + 1; j < nums.length; j++) { step(`Is ${nums[j]} greater than ${x}?`, () => [row('nums', nums, { [i]: 'look', [j]: 'now' })], 0); if (nums[j] > x) return nums[j]; }
            return -1;
          });
        }, 'def nextGreater(nums):\n    res = []\n    for i, x in enumerate(nums):\n        res.append(next((y for y in nums[i + 1:] if y > x), -1))\n    return res\n'),
        lane('Keep the ones still waiting', 'Monotonic stack', ({ nums }, step) => {
          const res = nums.map(() => -1), st = [];
          const pic = i => () => [row('nums', nums, { [i]: 'now' }), row('waiting', st.map(k => nums[k])), row('answer', res)];
          nums.forEach((x, i) => {
            while (st.length && nums[st[st.length - 1]] < x) { step(`${x} answers ${nums[st[st.length - 1]]}`, pic(i), st.length); res[st.pop()] = x; }
            st.push(i); step(`${x} now waits`, pic(i), st.length);
          });
          return res;
        }, 'def nextGreater(nums):\n    res = [-1] * len(nums)\n    st = []\n    for i, x in enumerate(nums):\n        while st and nums[st[-1]] < x:\n            res[st.pop()] = x\n        st.append(i)\n    return res\n')
      ]
    },
    {
      id: 'stairs', topic: 'dp', level: 'stairs', title: 'Castle Stairs: ways to climb n steps', demo: 6, sizes: [6, 20, 30],
      make: n => ({ n }),
      input: d => `n = ${d.n}`,
      when: 'Need every answer up to n later on? Keep the whole table. Need only the last one? Two variables.',
      lanes: [
        lane('Plain recursion', 'Call stack', ({ n }, step) => {
          const go = (k, depth) => { step(`ways(${k})`, () => [row('call depth', seq(depth + 1, i => n - i > k ? n - i : k))], depth); return k < 2 ? 1 : go(k - 1, depth + 1) + go(k - 2, depth + 1); };
          return go(n, 0);
        }, 'def climbStairs(n):\n    if n < 2:\n        return 1\n    return climbStairs(n - 1) + climbStairs(n - 2)\n'),
        lane('Table of answers', 'DP array', ({ n }, step) => {
          const best = [1, 1];
          for (let k = 2; k <= n; k++) { best[k] = best[k - 1] + best[k - 2]; step(`ways(${k}) = ${best[k - 1]} + ${best[k - 2]}`, () => [row('table', best, { [k]: 'now' })], best.length); }
          return best[n];
        }, 'def climbStairs(n):\n    ways = [1, 1]\n    for k in range(2, n + 1):\n        ways.append(ways[-1] + ways[-2])\n    return ways[n]\n'),
        lane('Keep only the last two', 'Two variables', ({ n }, step) => {
          let a = 1, b = 1;
          for (let k = 2; k <= n; k++) { [a, b] = [b, a + b]; step(`ways(${k}) = ${b}`, () => [row('last two', [a, b], { 1: 'now' })], 2); }
          return b;
        }, 'def climbStairs(n):\n    a, b = 1, 1\n    for _ in range(n - 1):\n        a, b = b, a + b\n    return b\n')
      ]
    },
    {
      id: 'coins', topic: 'dp', level: 'coins', title: 'Royal Mint: fewest coins for an amount', demo: 10, sizes: [10, 22, 1002],
      make: n => ({ coins: [1, 3, 4], amount: n }),
      input: d => `coins = [${d.coins}], amount = ${d.amount}`,
      when: 'Greedy is right for everyday currency (1, 2, 5, 10…). For any odd set of coins, only DP is safe.',
      lanes: [
        lane('Biggest coin first', 'Greedy, no structure', ({ coins, amount }, step) => {
          let left = amount; const used = [];
          for (const c of coins.slice().reverse()) while (left >= c) { left -= c; used.push(c); step(`Take ${c}, ${left} left`, () => [row('used', used)], used.length); }
          return left ? -1 : used.length;
        }, 'def coinChange(coins, amount):\n    used = 0\n    for c in sorted(coins, reverse=True):\n        used += amount // c\n        amount %= c\n    return -1 if amount else used\n'),
        lane('Try every choice', 'Recursion', ({ coins, amount }, step) => {
          const go = (a, path) => {
            step(`Amount ${a} left`, () => [row('coins taken', path)], path.length);
            if (a === 0) return 0;
            let best = Infinity;
            for (const c of coins) if (c <= a) { path.push(c); best = Math.min(best, 1 + go(a - c, path)); path.pop(); }
            return best;
          };
          const r = go(amount, []); return r === Infinity ? -1 : r;
        }, 'def coinChange(coins, amount):\n    def go(a):\n        if a == 0:\n            return 0\n        return min((1 + go(a - c) for c in coins if c <= a), default=10**9)\n    r = go(amount)\n    return -1 if r >= 10**9 else r\n'),
        lane('Solve small amounts first', 'DP array', ({ coins, amount }, step) => {
          const best = [0];
          for (let a = 1; a <= amount; a++) {
            best[a] = Infinity;
            for (const c of coins) if (c <= a) { best[a] = Math.min(best[a], best[a - c] + 1); step(`Amount ${a}: try coin ${c}`, () => [row('best', best.map(v => v === Infinity ? '∞' : v), { [a]: 'now', [a - c]: 'look' })], best.length); }
          }
          return best[amount] === Infinity ? -1 : best[amount];
        }, 'def coinChange(coins, amount):\n    best = [0] + [10**9] * amount\n    for a in range(1, amount + 1):\n        for c in coins:\n            if c <= a:\n                best[a] = min(best[a], best[a - c] + 1)\n    return -1 if best[amount] >= 10**9 else best[amount]\n')
      ]
    },
    {
      id: 'shortest', topic: 'graph', level: 'shortest', title: 'Royal Messenger: fewest roads between two towns', demo: 8, sizes: [10, 100, 1000],
      make(n) { return { n, edges: seq(n - 1, i => [i, i + 1]).concat([[0, n - 2]]), src: 0, dst: n - 1 }; },
      input: d => `n = ${d.n}, roads = ${d.edges.map(e => e.join('-')).join(' ')}, from ${d.src} to ${d.dst}`,
      when: 'DFS is fine for "is there any road?". For the fewest roads, you need the ring-by-ring order of BFS. If roads have lengths, use Dijkstra with a heap.',
      lanes: [
        lane('Go deep first', 'Neighbour list + recursion', ({ n, edges, src, dst }, step) => {
          const g = seq(n, () => []); edges.forEach(([a, b]) => { g[a].push(b); g[b].push(a); });
          const seen = new Set([src]);
          const go = (u, d) => {
            step(`At town ${u}, ${d} roads so far`, () => [row('towns', seq(n, i => i), Object.fromEntries(seq(n, i => [i, i === u ? 'now' : seen.has(i) ? 'good' : ''])))], seen.size + edges.length * 2);
            if (u === dst) return d;
            for (const v of g[u]) if (!seen.has(v)) { seen.add(v); const r = go(v, d + 1); if (r >= 0) return r; }
            return -1;
          };
          return go(src, 0);
        }),
        lane('BFS, scanning all roads', 'Edge list + queue', ({ edges, n, src, dst }, step) => {
          const dist = new Map([[src, 0]]), q = [src];
          for (let h = 0; h < q.length; h++) {
            const u = q[h];
            for (const [a, b] of edges) {
              step(`From ${u}: does road ${a}-${b} touch it?`, () => [row('towns', seq(n, i => i), { [u]: 'now' }), row('queue', q.slice(h))], dist.size + q.length);
              const v = a === u ? b : b === u ? a : -1;
              if (v >= 0 && !dist.has(v)) { dist.set(v, dist.get(u) + 1); q.push(v); }
            }
            if (dist.has(dst)) return dist.get(dst);
          }
          return -1;
        }),
        lane('BFS with a neighbour list', 'Adjacency list + queue', ({ n, edges, src, dst }, step) => {
          const g = seq(n, () => []);
          edges.forEach(([a, b]) => { g[a].push(b); g[b].push(a); step(`Note road ${a}-${b}`, () => [row('towns', seq(n, i => i), { [a]: 'now', [b]: 'now' })], edges.length * 2); });
          const dist = new Map([[src, 0]]), q = [src];
          for (let h = 0; h < q.length; h++) {
            const u = q[h];
            for (const v of g[u]) {
              step(`From ${u} to ${v}`, () => [row('towns', seq(n, i => i), { [u]: 'now', [v]: 'look' }), row('queue', q.slice(h))], edges.length * 2 + dist.size);
              if (!dist.has(v)) { dist.set(v, dist.get(u) + 1); if (v === dst) return dist.get(v); q.push(v); }
            }
          }
          return dist.has(dst) ? dist.get(dst) : -1;
        })
      ]
    },
    {
      id: 'queue', topic: 'queue', title: 'Ticket Counter: serve people in arrival order', demo: 6, sizes: [10, 100, 1000],
      make: n => ({ people: seq(n, i => i + 1) }),
      input: d => `people arrive as ${d.people}`,
      when: 'A stack is right when the newest item should go first, like undo. For fairness, use a queue.',
      lanes: [
        lane('Last in, first out', 'Stack', ({ people }, step) => {
          const st = people.slice(), out = [];
          while (st.length) { out.push(st.pop()); step(`Serve ${out[out.length - 1]}`, () => [row('waiting', st), row('served', out)], st.length); }
          return out;
        }),
        lane('Remove from the front, shift all', 'Plain array', ({ people }, step) => {
          const a = people.slice(), out = [];
          while (a.length) {
            out.push(a[0]); step(`Serve ${a[0]}`, () => [row('waiting', a, { 0: 'now' }), row('served', out)], a.length);
            for (let i = 0; i < a.length - 1; i++) { a[i] = a[i + 1]; step(`Move ${a[i]} one place forward`, () => [row('waiting', a, { [i]: 'look' }), row('served', out)], a.length); }
            a.pop();
          }
          return out;
        }),
        lane('Move the front pointer', 'Queue', ({ people }, step) => {
          const out = [];
          for (let h = 0; h < people.length; h++) { out.push(people[h]); step(`Serve ${people[h]}`, () => [row('line', people, Object.fromEntries(seq(people.length, i => [i, i === h ? 'now' : i < h ? 'off' : '']))), row('served', out)], people.length); }
          return out;
        })
      ], best: 2
    },
    {
      id: 'heap', topic: 'heap', title: 'Emergency Room: always treat the most urgent next', demo: 7, sizes: [10, 100, 1000],
      make(n, rnd) { return { urgency: shuffle(seq(n, i => i + 1), rnd) }; },
      input: d => `patients arrive with urgency ${d.urgency}`,
      when: 'Everyone already here and nobody new will come? Sorting once is just as good. A heap wins when arrivals and treatments keep mixing.',
      lanes: [
        lane('Search the whole room each time', 'Unsorted array', ({ urgency }, step) => {
          const a = [], out = [];
          for (const x of urgency) { a.push(x); step(`${x} arrives`, () => [row('room', a)], a.length); }
          while (a.length) {
            let b = 0;
            for (let i = 1; i < a.length; i++) { step(`Is ${a[i]} more urgent than ${a[b]}?`, () => [row('room', a, { [b]: 'good', [i]: 'now' })], a.length); if (a[i] > a[b]) b = i; }
            out.push(a.splice(b, 1)[0]); step(`Treat ${out[out.length - 1]}`, () => [row('room', a), row('treated', out)], a.length);
          }
          return out;
        }),
        lane('Keep the line sorted', 'Sorted array', ({ urgency }, step) => {
          const a = [], out = [];
          for (const x of urgency) {
            a.push(x); let i = a.length - 1;
            step(`${x} arrives`, () => [row('line', a, { [i]: 'now' })], a.length);
            while (i > 0 && a[i - 1] > x) { a[i] = a[i - 1]; a[--i] = x; step(`Slide ${x} back`, () => [row('line', a, { [i]: 'now' })], a.length); }
          }
          while (a.length) { out.push(a.pop()); step(`Treat ${out[out.length - 1]}`, () => [row('line', a), row('treated', out)], a.length); }
          return out;
        }),
        lane('Keep the biggest on top', 'Heap', ({ urgency }, step) => {
          const h = [], out = [];
          const swap = (i, j) => { [h[i], h[j]] = [h[j], h[i]]; step(`Swap ${h[i]} and ${h[j]}`, () => [row('heap', h, { [i]: 'now', [j]: 'look' }), row('treated', out)], h.length); };
          for (const x of urgency) {
            h.push(x); step(`${x} arrives`, () => [row('heap', h, { [h.length - 1]: 'now' })], h.length);
            for (let i = h.length - 1; i > 0 && h[(i - 1) >> 1] < h[i]; i = (i - 1) >> 1) swap(i, (i - 1) >> 1);
          }
          while (h.length) {
            out.push(h[0]); const last = h.pop();
            if (h.length) h[0] = last;
            step(`Treat ${out[out.length - 1]}`, () => [row('heap', h, { 0: 'now' }), row('treated', out)], h.length);
            for (let i = 0; ;) {
              let c = 2 * i + 1;
              if (c >= h.length) break;
              if (c + 1 < h.length && h[c + 1] > h[c]) c++;
              if (h[i] >= h[c]) break;
              swap(i, c); i = c;
            }
          }
          return out;
        })
      ]
    },
    {
      id: 'list', topic: 'list', title: 'Music Room: keep adding songs at the top', demo: 7, sizes: [10, 100, 1000],
      make: n => ({ songs: seq(n, i => i + 1) }),
      input: d => `add songs ${d.songs}, each at the top`,
      when: 'Want to jump straight to song number 500? An array does that in one step; a linked list must walk there.',
      lanes: [
        lane('Shift everything down', 'Array', ({ songs }, step) => {
          const a = [];
          for (const x of songs) {
            a.push(a[a.length - 1]);
            for (let i = a.length - 1; i > 0; i--) { a[i] = a[i - 1]; step(`Move ${a[i]} down`, () => [row('playlist', a, { [i]: 'look' })], a.length); }
            a[0] = x; step(`Put ${x} on top`, () => [row('playlist', a, { 0: 'now' })], a.length);
          }
          return a;
        }),
        lane('Point the new song at the old top', 'Linked list', ({ songs }, step) => {
          let head = null, size = 0;
          const walk = () => { const out = []; for (let p = head; p; p = p.next) out.push(p.v); return out; };
          for (const x of songs) { head = { v: x, next: head }; size++; step(`${x} is the new head`, () => [row('head →', walk(), { 0: 'now' })], size * 2); }
          return walk();
        })
      ]
    },
    {
      id: 'tree', topic: 'tree', title: 'Number Orchard: store numbers and look them up', demo: 7, sizes: [10, 100, 1000],
      make(n, rnd) { return { nums: shuffle(seq(n, i => i + 1), rnd) }; },
      input: d => `add ${d.nums}, then look up each one`,
      when: 'If the numbers arrive already sorted, a plain tree becomes one long chain. Real libraries use self-balancing trees. If order never matters, a hash map is faster still.',
      lanes: [
        lane('Just keep a list', 'Unsorted array', ({ nums }, step) => {
          const a = [];
          for (const x of nums) { a.push(x); step(`Add ${x}`, () => [row('list', a, { [a.length - 1]: 'now' })], a.length); }
          return nums.map(x => { let i = 0; for (; ; i++) { step(`Looking for ${x}`, () => [row('list', a, { [i]: 'now' })], a.length); if (a[i] === x) return true; } });
        }),
        lane('Keep a sorted list', 'Sorted array + binary search', ({ nums }, step) => {
          const a = [];
          for (const x of nums) {
            a.push(x); let i = a.length - 1; step(`Add ${x}`, () => [row('sorted', a, { [i]: 'now' })], a.length);
            while (i > 0 && a[i - 1] > x) { a[i] = a[i - 1]; a[--i] = x; step(`Slide ${x} into place`, () => [row('sorted', a, { [i]: 'now' })], a.length); }
          }
          return nums.map(x => { let l = 0, r = a.length - 1; while (l <= r) { const m = (l + r) >> 1; step(`Looking for ${x}`, () => [row('sorted', a, { [m]: 'now' })], a.length); if (a[m] === x) return true; if (a[m] < x) l = m + 1; else r = m - 1; } return false; });
        }),
        lane('Smaller left, bigger right', 'Binary search tree', ({ nums }, step) => {
          let top = null, size = 0;
          const inorder = (t, out = []) => { if (t) { inorder(t.l, out); out.push(t.v); inorder(t.r, out); } return out; };
          const pic = at => () => { const a = inorder(top); return [row('tree, left to right', a, { [a.indexOf(at)]: 'now' })]; };
          for (const x of nums) {
            if (!top) { top = { v: x }; size++; step(`${x} is the root`, pic(x), size * 3); continue; }
            for (let t = top; ;) {
              step(`${x} vs ${t.v}`, pic(t.v), size * 3);
              const k = x < t.v ? 'l' : 'r';
              if (!t[k]) { t[k] = { v: x }; size++; break; }
              t = t[k];
            }
          }
          return nums.map(x => { for (let t = top; t; t = x < t.v ? t.l : t.r) { step(`Looking for ${x} at ${t.v}`, pic(t.v), size * 3); if (t.v === x) return true; } return false; });
        })
      ]
    }
  ];

  const FULL = new Error('cap');
  // run one approach. record keeps a picture of every step (small inputs only).
  function run(l, data, record) {
    const out = { ops: 0, mem: 0, frames: [], capped: false, answer: undefined };
    const step = (note, draw, mem, bad) => {
      if (++out.ops > CAP) throw FULL;
      if (mem > out.mem) out.mem = mem;
      if (record) out.frames.push({ note, rows: draw(), bad: !!bad });
    };
    try { out.answer = l.run(data, step); }
    catch (e) { if (e !== FULL && !(e instanceof RangeError)) throw e; out.capped = true; out.ops = CAP; }
    return out;
  }

  // the whole comparison: a recorded demo plus step counts on growing inputs
  function measure(race, rnd) {
    const make = n => race.make(n, rnd), ref = race.best != null ? race.best : race.lanes.map(l => !l.why).lastIndexOf(true);
    const data = make(race.demo);
    const demo = race.lanes.map(l => run(l, data, true));
    const table = race.sizes.map(n => { const d = make(n); return { n, cells: race.lanes.map(l => run(l, d, false)) }; });
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const wrong = race.lanes.map((_, i) => [demo, ...table.map(t => t.cells)].some(c => !c[i].capped && !c[ref].capped && !same(c[i].answer, c[ref].answer)));
    const last = table[table.length - 1].cells;
    const winner = race.lanes.map((_, i) => i).filter(i => !wrong[i]).sort((a, b) => last[a].ops - last[b].ops || last[a].mem - last[b].mem)[0];
    return { data, demo, table, wrong, winner, ref };
  }

  if (typeof module !== 'undefined' && module.exports) { require('./race-more.js')({ RACES, lane, row, pairs, seq }); require('./race-worlds.js')({ RACES, lane, row, pairs, seq }); }
  const api = { RACES, lane, row, pairs, seq, CAP, run, measure, byId: id => RACES.find(r => r.id === id), forLevel: l => RACES.some(r => r.id === l.id) ? l.id : l.race || '', forTopic: t => ({ hash: 'twosum', binary: 'bsearch', stack: 'parens', queue: 'queue', heap: 'heap', list: 'list', tree: 'tree', graph: 'shortest', window: 'longest', dp: 'coins' })[t] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DSARaceData = api;
})(this);
