/* race-more.js — comparisons for the rest of the levels, and approaches that FAIL on purpose.
   A lane with `why` gives a wrong answer; step(..., true) marks the step where its mistake happens. */
(function (root) {
  'use strict';
  function extend({ RACES, lane, row, pairs, seq }) {
    const at = i => ({ [i]: 'now' });
    const one = (label, values, i) => () => [row(label, values, at(i))];
    const two = (label, values, label2, values2, i) => () => [row(label, values, i == null ? {} : at(i)), row(label2, values2)];
    const race = (id, topic, title, make, input, when, lanes, demo = 8, sizes = [10, 100, 1000]) =>
      RACES.push({ id, topic, level: id, title, demo, sizes, make, input, when, lanes });
    const fail = (name, uses, why, run, py) => Object.assign(lane(name, uses, run, py), { why });
    const add = (id, ...lanes) => RACES.find(r => r.id === id).lanes.push(...lanes);
    const nums = d => `nums = [${d.nums}]`;

    // ---------- wrong choices for the comparisons that already exist ----------
    add('twosum', fail('A set of seen numbers', 'Set', 'A set only remembers that a number was seen, not where. The question asks for positions, so this needs a map from number to position.',
      ({ nums: a, target }, step) => {
        const seen = new Set();
        for (let i = 0; i < a.length; i++) {
          const need = target - a[i], hit = seen.has(need);
          step(hit ? `Found ${need}, but which position was it? The set does not know` : `Seen ${need} already?`, () => [row('nums', a, at(i)), row('set', [...seen])], seen.size, hit);
          if (hit) return [need, a[i]];
          seen.add(a[i]);
        }
        return [];
      }, 'def twoSum(nums, target):\n    seen = set()\n    for x in nums:\n        if target - x in seen:\n            return [target - x, x]\n        seen.add(x)\n    return []\n'));
    add('unique', fail('A set of letters seen so far', 'Set', 'When you first meet a letter you cannot know whether it comes again later. A set forgets how many times each letter appears.',
      ({ s }, step) => {
        const seen = new Set();
        for (let i = 0; i < s.length; i++) {
          const fresh = !seen.has(s[i]);
          step(fresh ? `"${s[i]}" is new, so answer ${i} (it may still come again!)` : `"${s[i]}" seen`, () => [row('s', [...s], at(i)), row('set', [...seen])], seen.size, fresh);
          if (fresh) return i;
          seen.add(s[i]);
        }
        return -1;
      }, 'def firstUnique(s):\n    seen = set()\n    for i, c in enumerate(s):\n        if c not in seen:\n            return i\n        seen.add(c)\n    return -1\n'));
    const longest = RACES.find(r => r.id === 'longest');
    // "dvdf…": the best piece starts in the middle of an earlier one
    longest.make = n => ({ s: 'dvd' + seq(n - 3, i => (n <= 26 ? 'abcefghijklm'[i % 12] : String.fromCodePoint(0x100 + i))).join('') });
    add('longest', fail('Empty the set on a repeat', 'Set, cleared each time', 'Clearing the set throws away good letters after the first copy. Only the letters up to that copy must leave: slide, do not restart.',
      ({ s }, step) => {
        const seen = new Set(); let best = 0;
        for (let i = 0; i < s.length; i++) {
          const rep = seen.has(s[i]);
          step(rep ? `"${s[i]}" repeats: throwing everything away` : `Add "${s[i]}"`, () => [row('s', [...s], at(i)), row('set', [...seen])], seen.size, rep);
          if (rep) seen.clear();
          seen.add(s[i]); best = Math.max(best, seen.size);
        }
        return best;
      }, 'def longestUnique(s):\n    seen = set()\n    best = 0\n    for c in s:\n        if c in seen:\n            seen.clear()\n        seen.add(c)\n        best = max(best, len(seen))\n    return best\n'));
    add('kadane', fail('Add up the positives', 'One counter', 'The chests must be next to each other. Skipping the cursed ones glues separate stretches together.',
      ({ nums: a }, step) => {
        let sum = 0;
        for (let i = 0; i < a.length; i++) { if (a[i] > 0) sum += a[i]; step(a[i] > 0 ? `Take ${a[i]}, total ${sum}` : `Skip ${a[i]} (not allowed: it breaks the stretch)`, one('nums', a, i), 1, a[i] <= 0); }
        return sum;
      }, 'def maxSubArray(nums):\n    return sum(x for x in nums if x > 0)\n'));
    add('bsearch', fail('Put it all in a set', 'Set', 'A set answers "is it there?" but has no positions, so it cannot say where.',
      ({ nums: a, target }, step) => {
        const set = new Set();
        a.forEach((x, i) => { set.add(x); step(`Add ${x}`, two('nums', a, 'set', [...set], i), set.size); });
        step(`${target} is in the set, but at which index? Guessing 0`, two('nums', a, 'set', [...set]), set.size, true);
        return set.has(target) ? 0 : -1;
      }, 'def search(nums, target):\n    return 0 if target in set(nums) else -1\n'));
    const greater = RACES.find(r => r.id === 'greater');
    greater.make = n => ({ nums: seq(n - 2, i => n - i).concat([n + 1, n + 2]) });
    add('greater', fail('Remember the biggest on the right', 'One variable', 'The question wants the NEXT taller one, not the tallest. One variable cannot hold the ones in between.',
      ({ nums: a }, step) => {
        const res = a.map(() => -1); let big = -1;
        for (let i = a.length - 1; i >= 0; i--) {
          if (big > a[i]) res[i] = big;
          const next = a.slice(i + 1).find(v => v > a[i]);
          step(`Answer for ${a[i]}: ${res[i]}`, two('nums', a, 'answer', res, i), 1, next !== undefined && next !== res[i]);
          big = Math.max(big, a[i]);
        }
        return res;
      }, 'def nextGreater(nums):\n    res = [-1] * len(nums)\n    big = -1\n    for i in range(len(nums) - 1, -1, -1):\n        if big > nums[i]:\n            res[i] = big\n        big = max(big, nums[i])\n    return res\n'));
    add('stairs', fail('One counter', 'One variable', 'The ways do not grow by one per stair. Each stair is reached from the two below, so you need both of their answers.',
      ({ n }, step) => { let w = 1; for (let k = 2; k <= n; k++) { w++; step(`ways(${k}) = ${w}`, one('ways', [w], 0), 1, k === 4); } return w; },
      'def climbStairs(n):\n    ways = 1\n    for _ in range(n - 1):\n        ways += 1\n    return ways\n'));

    const explain = (id, why) => { RACES.find(r => r.id === id).lanes[0].why = why; };
    explain('parens', 'A counter forgets which kind of door was opened last, so "([)]" looks fine to it.');
    explain('coins', 'Taking the biggest coin first can leave a remainder that needs many small coins.');
    explain('shortest', 'Going deep finds A road first, not the one with the fewest steps.');
    explain('queue', 'A stack serves the newest person first, so the order is backwards.');

    // ---------- arrays and strings ----------
    race('sum', 'array', 'Count the Coins: add everything up', n => ({ nums: seq(n, i => 1 + i % 3) }), nums,
      'Need the sum of many different ranges? Then a prefix-sum array pays off.', [
        lane('Running total', 'One variable', ({ nums: a }, step) => { let t = 0; a.forEach((x, i) => { t += x; step(`total = ${t}`, one('nums', a, i), 1); }); return t; },
          'def sumAll(nums):\n    total = 0\n    for x in nums:\n        total += x\n    return total\n'),
        lane('Push all, then pop and add', 'Stack', ({ nums: a }, step) => {
          const st = []; let t = 0;
          a.forEach((x, i) => { st.push(x); step(`Push ${x}`, two('nums', a, 'stack', st, i), st.length); });
          while (st.length) { t += st.pop(); step(`total = ${t}`, two('nums', a, 'stack', st), a.length); }
          return t;
        }, 'def sumAll(nums):\n    stack = list(nums)\n    total = 0\n    while stack:\n        total += stack.pop()\n    return total\n'),
        fail('Put them in a set first', 'Set', 'A set keeps each value only once, so repeated coins disappear.', ({ nums: a }, step) => {
          const set = new Set();
          a.forEach((x, i) => { const rep = set.has(x); set.add(x); step(rep ? `${x} is already there: this coin is lost` : `Add ${x}`, two('nums', a, 'set', [...set], i), set.size, rep); });
          return [...set].reduce((s, x) => s + x, 0);
        }, 'def sumAll(nums):\n    return sum(set(nums))\n')
      ]);
    race('max', 'array', 'Find the Chief: the largest value', n => ({ nums: seq(n, i => -1 - ((i * 7) % n)).reverse() }), nums,
      'Values keep arriving and you keep asking for the largest? Use a heap.', [
        lane('One best-so-far', 'One variable', ({ nums: a }, step) => { let b = a[0]; a.forEach((x, i) => { b = Math.max(b, x); step(`best = ${b}`, one('nums', a, i), 1); }); return b; },
          'def findMax(nums):\n    best = nums[0]\n    for x in nums:\n        best = max(best, x)\n    return best\n'),
        lane('Sort, take the last', 'Sorted array', ({ nums: a }, step) => {
          const s = a.slice().sort((x, y) => { step(`Compare ${x} and ${y}`, one('nums', a, -1), a.length); return x - y; });
          step(`Last of sorted is ${s[s.length - 1]}`, one('sorted', s, s.length - 1), a.length);
          return s[s.length - 1];
        }, 'def findMax(nums):\n    return sorted(nums)[-1]\n'),
        fail('Start the best at 0', 'One variable', 'When every number is negative, 0 is bigger than all of them and was never in the list. Start with the first item.',
          ({ nums: a }, step) => { let b = 0; a.forEach((x, i) => { b = Math.max(b, x); step(`best = ${b}`, one('nums', a, i), 1, i === 0); }); return b; },
          'def findMax(nums):\n    best = 0\n    for x in nums:\n        best = max(best, x)\n    return best\n')
      ]);
    const word = n => ({ s: seq(n, i => 'abcdefghijklmnopqrstuvwxyz'[i % 26]).join('') });
    race('reverse', 'stack', 'Mirror Lake: reverse the word', word, d => `s = "${d.s}"`,
      'A stack is the natural choice when items arrive one at a time and you cannot see the end yet.', [
        lane('Swap from both ends', 'Array, two pointers', ({ s }, step) => {
          const a = [...s];
          for (let l = 0, r = a.length - 1; l < r; l++, r--) { [a[l], a[r]] = [a[r], a[l]]; step(`Swap ${a[l]} and ${a[r]}`, () => [row('s', a, { [l]: 'now', [r]: 'now' })], a.length); }
          return a.join('');
        }, 'def reverse(s):\n    a = list(s)\n    l, r = 0, len(a) - 1\n    while l < r:\n        a[l], a[r] = a[r], a[l]\n        l, r = l + 1, r - 1\n    return "".join(a)\n'),
        lane('Push all, pop all', 'Stack', ({ s }, step) => {
          const st = []; let out = '';
          [...s].forEach((c, i) => { st.push(c); step(`Push ${c}`, two('s', [...s], 'stack', st, i), st.length); });
          while (st.length) { out += st.pop(); step(`Pop: ${out}`, two('stack', st, 'out', [...out]), s.length); }
          return out;
        }, 'def reverse(s):\n    stack = list(s)\n    return "".join(stack.pop() for _ in range(len(stack)))\n'),
        fail('Push all, take from the front', 'Queue', 'A queue gives things back in the order they came, so nothing gets reversed. Reversing needs last in, first out.', ({ s }, step) => {
          const q = [...s]; let out = '';
          while (q.length) { out += q.shift(); step(`Take from front: ${out}`, two('queue', q, 'out', [...out]), s.length, out.length === 1); }
          return out;
        }, 'from collections import deque\ndef reverse(s):\n    q = deque(s)\n    return "".join(q.popleft() for _ in range(len(q)))\n')
      ]);
    race('palin', 'window', 'Echo Cave: same both ways?', n => ({ s: 'x'.repeat((n - 4) >> 1) + 'aabb' + 'x'.repeat((n - 4) >> 1) }), d => `s = "${d.s}"`,
      'Reading from a stream that you can only see once? A stack of the first half works.', [
        lane('Compare from both ends', 'Two pointers', ({ s }, step) => {
          for (let l = 0, r = s.length - 1; l < r; l++, r--) { step(`${s[l]} vs ${s[r]}`, () => [row('s', [...s], { [l]: 'now', [r]: 'now' })], 2); if (s[l] !== s[r]) return false; }
          return true;
        }, 'def isPalindrome(s):\n    l, r = 0, len(s) - 1\n    while l < r:\n        if s[l] != s[r]:\n            return False\n        l, r = l + 1, r - 1\n    return True\n'),
        lane('Stack of every letter', 'Stack', ({ s }, step) => {
          const st = [];
          [...s].forEach((c, i) => { st.push(c); step(`Push ${c}`, two('s', [...s], 'stack', st, i), st.length); });
          for (let i = 0; i < s.length; i++) { const c = st.pop(); step(`${s[i]} vs ${c}`, two('s', [...s], 'stack', st, i), s.length); if (c !== s[i]) return false; }
          return true;
        }, 'def isPalindrome(s):\n    stack = list(s)\n    return all(c == stack.pop() for c in s)\n'),
        fail('Count the letters', 'Hash map', 'Counts throw the order away. They can only say the letters COULD be rearranged into a palindrome.', ({ s }, step) => {
          const n = new Map();
          [...s].forEach((c, i) => { n.set(c, (n.get(c) || 0) + 1); step(`Count ${c}`, () => [row('s', [...s], at(i)), pairs('count', n)], n.size); });
          const ok = [...n.values()].filter(v => v % 2).length <= 1;
          step(`At most one odd count, so it says ${ok}. The order was never checked!`, () => [pairs('count', n)], n.size, true);
          return ok;
        }, 'def isPalindrome(s):\n    return sum(s.count(c) % 2 for c in set(s)) <= 1\n')
      ]);

    // ---------- searching ----------
    race('insert', 'binary', 'Where Does It Fit?', n => ({ nums: seq(n, i => 2 * i), target: 2 * n - 3 }), d => `nums = [${d.nums}], target = ${d.target}`,
      'Inserting and removing all the time? A balanced tree keeps order without shifting.', [
        lane('Walk until not smaller', 'Array', ({ nums: a, target }, step) => { let i = 0; for (; i < a.length; i++) { step(`${a[i]} < ${target}?`, one('nums', a, i), 1); if (a[i] >= target) break; } return i; },
          'def searchInsert(nums, target):\n    for i, x in enumerate(nums):\n        if x >= target:\n            return i\n    return len(nums)\n'),
        fail('Map each number to its index', 'Hash map', 'A hash map only finds keys that exist. A missing number has no entry, and the map has no idea what is bigger or smaller.', ({ nums: a, target }, step) => {
          const m = new Map();
          a.forEach((x, i) => { m.set(x, i); step(`Store ${x}→${i}`, () => [row('nums', a, at(i)), pairs('index', m)], m.size); });
          step(`${target} is not a key: the map cannot say where it goes`, () => [pairs('index', m)], m.size, true);
          return m.has(target) ? m.get(target) : -1;
        }, 'def searchInsert(nums, target):\n    return {x: i for i, x in enumerate(nums)}.get(target, -1)\n'),
        lane('Halve the range', 'Sorted array + binary search', ({ nums: a, target }, step) => {
          let l = 0, r = a.length;
          while (l < r) { const m = (l + r) >> 1; step(`Middle is ${a[m]}`, one('nums', a, m), 2); if (a[m] < target) l = m + 1; else r = m; }
          return l;
        }, 'def searchInsert(nums, target):\n    l, r = 0, len(nums)\n    while l < r:\n        m = (l + r) // 2\n        if nums[m] < target:\n            l = m + 1\n        else:\n            r = m\n    return l\n')
      ]);
    race('count', 'binary', 'Twin Footprints: how many times?', n => ({ nums: seq(n, i => (i < n >> 1 ? 0 : 1)), target: 1 }), d => `nums = [${d.nums}], target = ${d.target}`,
      'Array not sorted? Then count with one walk, or build a map if you will ask many times.', [
        lane('Count while walking', 'Array', ({ nums: a, target }, step) => { let c = 0; a.forEach((x, i) => { if (x === target) c++; step(`count = ${c}`, one('nums', a, i), 1); }); return c; },
          'def countOf(nums, target):\n    return sum(1 for x in nums if x == target)\n'),
        fail('One binary search', 'Binary search, stop at first hit', 'It stops at SOME copy and counts only that one. You need the first position and the position after the last.', ({ nums: a, target }, step) => {
          let l = 0, r = a.length - 1;
          while (l <= r) { const m = (l + r) >> 1, hit = a[m] === target; step(hit ? 'Found one, so count 1. The others are ignored' : `Middle is ${a[m]}`, one('nums', a, m), 2, hit); if (hit) return 1; if (a[m] < target) l = m + 1; else r = m - 1; }
          return 0;
        }, 'def countOf(nums, target):\n    return 1 if target in nums else 0\n'),
        lane('Find both edges', 'Binary search twice', ({ nums: a, target }, step) => {
          const edge = x => { let l = 0, r = a.length; while (l < r) { const m = (l + r) >> 1; step(`Edge for ${x}: middle is ${a[m]}`, one('nums', a, m), 2); if (a[m] < x) l = m + 1; else r = m; } return l; };
          return edge(target + 1) - edge(target);
        }, 'from bisect import bisect_left, bisect_right\ndef countOf(nums, target):\n    return bisect_right(nums, target) - bisect_left(nums, target)\n')
      ]);
    race('rotated', 'binary', 'The Spinning Floor: smallest value', n => ({ nums: seq(n, i => (i + (n >> 1) + 1) % n) }), nums,
      'With repeated values the halving can get stuck; then move one edge at a time.', [
        lane('Look at everything', 'Array', ({ nums: a }, step) => { let b = a[0]; a.forEach((x, i) => { b = Math.min(b, x); step(`smallest = ${b}`, one('nums', a, i), 1); }); return b; },
          'def findMin(nums):\n    return min(nums)\n'),
        fail('Take the first item', 'Treat it as sorted', 'The array was rotated, so the first item is no longer the smallest.', ({ nums: a }, step) => { step(`First item is ${a[0]}`, one('nums', a, 0), 0, true); return a[0]; },
          'def findMin(nums):\n    return nums[0]\n'),
        lane('Compare middle with the right end', 'Binary search', ({ nums: a }, step) => {
          let l = 0, r = a.length - 1;
          while (l < r) { const m = (l + r) >> 1; step(`${a[m]} vs right end ${a[r]}`, () => [row('nums', a, { [m]: 'now', [r]: 'look' })], 2); if (a[m] > a[r]) l = m + 1; else r = m; }
          return a[l];
        }, 'def findMin(nums):\n    l, r = 0, len(nums) - 1\n    while l < r:\n        m = (l + r) // 2\n        if nums[m] > nums[r]:\n            l = m + 1\n        else:\n            r = m\n    return nums[l]\n')
      ]);

    // ---------- stack ----------
    race('temps', 'stack', 'Days until warmer', n => ({ nums: seq(n - 1, i => n - i).concat([n + 1]) }), nums,
      'If values only range over a few numbers, remembering the next day for each value also works.', [
        lane('Look ahead from each day', 'Array', ({ nums: a }, step) => a.map((x, i) => {
          for (let j = i + 1; j < a.length; j++) { step(`Is day ${j} warmer than ${x}?`, () => [row('temps', a, { [i]: 'look', [j]: 'now' })], 0); if (a[j] > x) return j - i; }
          return 0;
        }), 'def dailyTemperatures(nums):\n    return [next((j - i for j in range(i + 1, len(nums)) if nums[j] > x), 0) for i, x in enumerate(nums)]\n'),
        fail('Only check tomorrow', 'One comparison', 'The warmer day can be many days away. You must keep every day that is still waiting.', ({ nums: a }, step) => a.map((x, i) => {
          const res = a[i + 1] > x ? 1 : 0, truth = a.slice(i + 1).some(v => v > x);
          step(`Day ${i}: ${res}`, one('temps', a, i), 0, truth && !res);
          return res;
        }), 'def dailyTemperatures(nums):\n    return [1 if i + 1 < len(nums) and nums[i + 1] > x else 0 for i, x in enumerate(nums)]\n'),
        lane('Days still waiting', 'Monotonic stack', ({ nums: a }, step) => {
          const res = a.map(() => 0), st = [];
          a.forEach((x, i) => {
            while (st.length && a[st[st.length - 1]] < x) { const k = st.pop(); res[k] = i - k; step(`Day ${k} waited ${i - k}`, two('temps', a, 'waiting', st.map(q => a[q]), i), st.length); }
            st.push(i); step(`Day ${i} waits`, two('temps', a, 'waiting', st.map(q => a[q]), i), st.length);
          });
          return res;
        }, 'def dailyTemperatures(nums):\n    res = [0] * len(nums)\n    st = []\n    for i, x in enumerate(nums):\n        while st and nums[st[-1]] < x:\n            k = st.pop()\n            res[k] = i - k\n        st.append(i)\n    return res\n')
      ]);
    race('histogram', 'stack', 'Largest rectangle', n => ({ nums: seq(n, i => (i === 1 || i === 2 ? 9 : 1)) }), nums,
      'A segment tree also works, but the stack is shorter and faster.', [
        lane('Every stretch of bars', 'Array', ({ nums: a }, step) => {
          let best = 0;
          for (let i = 0; i < a.length; i++) { let low = a[i]; for (let j = i; j < a.length; j++) { low = Math.min(low, a[j]); best = Math.max(best, low * (j - i + 1)); step(`Bars ${i}..${j}: ${low} × ${j - i + 1}`, () => [row('bars', a, { [i]: 'look', [j]: 'now' })], 0); } }
          return best;
        }, 'def largestRectangle(nums):\n    best = 0\n    for i in range(len(nums)):\n        low = nums[i]\n        for j in range(i, len(nums)):\n            low = min(low, nums[j])\n            best = max(best, low * (j - i + 1))\n    return best\n'),
        fail('Shortest bar × all the width', 'One variable', 'A narrow rectangle of tall bars can beat a wide flat one.', ({ nums: a }, step) => {
          let low = a[0];
          a.forEach((x, i) => { low = Math.min(low, x); step(`lowest = ${low}`, one('bars', a, i), 1); });
          step(`${low} × ${a.length} = ${low * a.length}. The two tall bars were never tried`, () => [row('bars', a, { 1: 'look', 2: 'look' })], 1, true);
          return low * a.length;
        }, 'def largestRectangle(nums):\n    return min(nums) * len(nums)\n'),
        lane('Bars still growing', 'Monotonic stack', ({ nums: a }, step) => {
          const st = []; let best = 0;
          for (let i = 0; i <= a.length; i++) {
            const h = i === a.length ? 0 : a[i];
            while (st.length && a[st[st.length - 1]] >= h) { const top = a[st.pop()], w = i - (st.length ? st[st.length - 1] + 1 : 0); best = Math.max(best, top * w); step(`Close ${top} × ${w}, best ${best}`, two('bars', a, 'stack', st.map(q => a[q]), i), st.length); }
            st.push(i); step(`Keep bar ${i}`, two('bars', a, 'stack', st.map(q => a[q] ?? 0), i), st.length);
          }
          return best;
        }, 'def largestRectangle(nums):\n    st, best = [], 0\n    for i, h in enumerate(nums + [0]):\n        while st and nums[st[-1]] >= h:\n            top = nums[st.pop()]\n            left = st[-1] + 1 if st else 0\n            best = max(best, top * (i - left))\n        st.append(i)\n    return best\n')
      ], 7);

    // ---------- dynamic programming ----------
    race('robber', 'dp', 'Rob houses, never two neighbours', n => ({ nums: seq(n, i => [2, 3, 2, 0, 0][i % 5]) }), nums,
      'Houses in a circle? Run it twice: once without the first, once without the last.', [
        lane('Try both choices', 'Recursion', ({ nums: a }, step) => {
          const go = i => { if (i >= a.length) return 0; step(`House ${i}: take it or skip it`, one('houses', a, i), a.length - i); return Math.max(a[i] + go(i + 2), go(i + 1)); };
          return go(0);
        }, 'def rob(nums):\n    def go(i):\n        if i >= len(nums):\n            return 0\n        return max(nums[i] + go(i + 2), go(i + 1))\n    return go(0)\n'),
        lane('Best for each house', 'DP array', ({ nums: a }, step) => {
          const b = [];
          a.forEach((x, i) => { b[i] = Math.max((b[i - 2] || 0) + x, b[i - 1] || 0); step(`best[${i}] = ${b[i]}`, two('houses', a, 'best', b, i), b.length); });
          return b[b.length - 1];
        }, 'def rob(nums):\n    best = [0, 0]\n    for x in nums:\n        best.append(max(best[-2] + x, best[-1]))\n    return best[-1]\n'),
        fail('Biggest house first', 'Greedy + set of blocked houses', 'Taking the richest house blocks both neighbours, which together can be worth more.', ({ nums: a }, step) => {
          const no = new Set(); let t = 0;
          for (const [x, i] of a.map((x, i) => [x, i]).sort((p, q) => q[0] - p[0])) {
            if (no.has(i) || !x) continue;
            t += x; no.add(i - 1).add(i).add(i + 1);
            step(`Rob house ${i} (${x}): total ${t}, neighbours blocked`, one('houses', a, i), no.size, x === 3);
          }
          return t;
        }, 'def rob(nums):\n    no, total = set(), 0\n    for i in sorted(range(len(nums)), key=lambda i: -nums[i]):\n        if i not in no:\n            total += nums[i]\n            no.update((i - 1, i, i + 1))\n    return total\n'),
        lane('Keep the last two bests', 'Two variables', ({ nums: a }, step) => {
          let p = 0, c = 0;
          a.forEach((x, i) => { [p, c] = [c, Math.max(p + x, c)]; step(`best = ${c}`, two('houses', a, 'last two', [p, c], i), 2); });
          return c;
        }, 'def rob(nums):\n    prev = cur = 0\n    for x in nums:\n        prev, cur = cur, max(prev + x, cur)\n    return cur\n')
      ]);
    race('lis', 'dp', 'Longest rising subsequence', n => ({ nums: seq(n, i => (i % 2 ? 1000 + i : i)) }), nums,
      'Need the actual sequence, not just its length? The DP array with a "came from" list is easiest.', [
        lane('Take or skip, every way', 'Recursion', ({ nums: a }, step) => {
          const go = (i, last) => { if (i === a.length) return 0; step(`At ${a[i]}`, one('nums', a, i), a.length - i); const skip = go(i + 1, last); return a[i] > last ? Math.max(skip, 1 + go(i + 1, a[i])) : skip; };
          return go(0, -Infinity);
        }, 'def lengthOfLIS(nums):\n    def go(i, last):\n        if i == len(nums):\n            return 0\n        best = go(i + 1, last)\n        if nums[i] > last:\n            best = max(best, 1 + go(i + 1, nums[i]))\n        return best\n    return go(0, float("-inf"))\n'),
        lane('Longest ending at each', 'DP array', ({ nums: a }, step) => {
          const b = a.map(() => 1);
          for (let i = 0; i < a.length; i++) for (let j = 0; j < i; j++) { if (a[j] < a[i]) b[i] = Math.max(b[i], b[j] + 1); step(`Can ${a[i]} follow ${a[j]}?`, two('nums', a, 'best', b, i), b.length); }
          return Math.max(0, ...b);
        }, 'def lengthOfLIS(nums):\n    best = [1] * len(nums)\n    for i in range(len(nums)):\n        for j in range(i):\n            if nums[j] < nums[i]:\n                best[i] = max(best[i], best[j] + 1)\n    return max(best, default=0)\n'),
        fail('Count one rising run', 'One counter', 'A subsequence may skip items. Resetting at every drop only finds neighbours.', ({ nums: a }, step) => {
          let run = 1, best = 1;
          a.forEach((x, i) => { if (i) run = x > a[i - 1] ? run + 1 : 1; best = Math.max(best, run); step(`run = ${run}`, one('nums', a, i), 2, i > 0 && x < a[i - 1]); });
          return best;
        }, 'def lengthOfLIS(nums):\n    run = best = 1\n    for i in range(1, len(nums)):\n        run = run + 1 if nums[i] > nums[i - 1] else 1\n        best = max(best, run)\n    return best\n'),
        lane('Smallest tail of each length', 'Sorted array + binary search', ({ nums: a }, step) => {
          const t = [];
          a.forEach((x, i) => { let l = 0, r = t.length; while (l < r) { const m = (l + r) >> 1; step(`Where does ${x} go?`, two('nums', a, 'tails', t, i), t.length); if (t[m] < x) l = m + 1; else r = m; } t[l] = x; step(`Put ${x} at ${l}`, two('nums', a, 'tails', t, i), t.length); });
          return t.length;
        }, 'from bisect import bisect_left\ndef lengthOfLIS(nums):\n    tails = []\n    for x in nums:\n        i = bisect_left(tails, x)\n        tails[i:i + 1] = [x]\n    return len(tails)\n')
      ]);

    // ---------- linked lists ----------
    const listPy = body => body;
    const walkRows = (a, i) => () => [row('head →', a, at(i))];
    race('listsum', 'list', 'Chain Bridge: add up the list', n => ({ head: seq(n, i => 1 + i % 3) }), d => `head = ${d.head.join(' → ')}`,
      'Recursion reads nicely but a very long list can overflow the call stack.', [
        lane('Walk the chain', 'Linked list, one pointer', ({ head }, step) => { let t = 0; head.forEach((x, i) => { t += x; step(`total = ${t}`, walkRows(head, i), 1); }); return t; },
          listPy('def listSum(head):\n    total = 0\n    while head:\n        total += head.val\n        head = head.next\n    return total\n')),
        lane('Copy to an array first', 'Array', ({ head }, step) => {
          const a = []; let t = 0;
          head.forEach((x, i) => { a.push(x); step(`Copy ${x}`, two('head →', head, 'array', a, i), a.length); });
          a.forEach(x => { t += x; step(`total = ${t}`, two('head →', head, 'array', a), a.length); });
          return t;
        }),
        fail('Collect into a set', 'Set', 'A set drops repeated values, so their weight is lost.', ({ head }, step) => {
          const set = new Set();
          head.forEach((x, i) => { const rep = set.has(x); set.add(x); step(rep ? `${x} again: dropped` : `Add ${x}`, two('head →', head, 'set', [...set], i), set.size, rep); });
          return [...set].reduce((s, x) => s + x, 0);
        })
      ]);
    race('revlist', 'list', 'Turn the chain around', n => ({ head: seq(n, i => i + 1) }), d => `head = ${d.head.join(' → ')}`,
      'The stack version is easy to get right; the pointer version uses no extra memory and is what interviewers ask for.', [
        lane('Push all, pop all', 'Stack', ({ head }, step) => {
          const st = [], out = [];
          head.forEach((x, i) => { st.push(x); step(`Push ${x}`, two('head →', head, 'stack', st, i), st.length); });
          while (st.length) { out.push(st.pop()); step(`Pop ${out[out.length - 1]}`, two('stack', st, 'new list', out), head.length); }
          return out;
        }),
        fail('Through a queue', 'Queue', 'A queue keeps the order, so the list comes out unchanged.', ({ head }, step) => {
          const q = head.slice(), out = [];
          while (q.length) { out.push(q.shift()); step(`Take ${out[out.length - 1]}`, two('queue', q, 'new list', out), head.length, out.length === 1); }
          return out;
        }),
        lane('Flip each arrow', 'Linked list, three pointers', ({ head }, step) => {
          const out = [];
          head.forEach((x, i) => { out.unshift(x); step(`Point ${x} backwards`, () => [row('left to do', head.slice(i + 1)), row('reversed →', out, at(0))], 3); });
          return out;
        })
      ]);
    race('middle', 'list', 'Find the middle of the chain', n => ({ head: seq(n, i => (i === n >> 1 ? 5000 : i)) }), d => `head = ${d.head.join(' → ')}`,
      'Knowing the length already? Just walk half of it.', [
        lane('Count, then walk half', 'Linked list, two passes', ({ head }, step) => {
          head.forEach((_, i) => step(`Counting: ${i + 1}`, walkRows(head, i), 1));
          for (let i = 0; i <= head.length >> 1; i++) step(`Walking to the middle: ${i}`, walkRows(head, i), 1);
          return head[head.length >> 1];
        }),
        fail('Sort and take the median', 'Sorted array', 'The middle means the middle POSITION. Sorting moves every node somewhere else.', ({ head }, step) => {
          const s = head.slice().sort((x, y) => { step(`Sorting: ${x} and ${y}`, one('copy', head, -1), head.length); return x - y; });
          step(`Middle of the sorted copy is ${s[s.length >> 1]}`, one('sorted', s, s.length >> 1), head.length, true);
          return s[s.length >> 1];
        }),
        lane('Slow and fast pointers', 'Linked list, one pass', ({ head }, step) => {
          let s = 0;
          for (let f = 0; f + 1 < head.length; f += 2) { s++; step(`slow at ${s}, fast at ${f + 2}`, () => [row('head →', head, { [s]: 'now', [f + 2]: 'look' })], 2); }
          return head[s];
        })
      ]);
    race('merge', 'list', 'Merge two sorted chains', n => ({ a: seq(n >> 1, i => i + 1), b: seq(n >> 1, i => (n >> 1) + i + 1) }), d => `a = ${d.a.join(' → ')}, b = ${d.b.join(' → ')}`,
      'Merging many lists at once? Keep their front nodes in a heap.', [
        lane('Put together and sort again', 'Array + sort', ({ a, b }, step) => {
          const all = [];
          a.concat(b).forEach(x => { all.push(x); step(`Collect ${x}`, one('all', all, all.length - 1), all.length); });
          all.sort((x, y) => { step(`Sorting: ${x} and ${y}`, one('all', all, -1), all.length); return x - y; });
          return all;
        }),
        fail('Take turns', 'Zip the two lists', 'Taking turns ignores the values. Always take the smaller of the two front nodes.', ({ a, b }, step) => {
          const out = [];
          for (let i = 0; i < Math.max(a.length, b.length); i++) for (const src of [a, b]) if (i < src.length) { out.push(src[i]); step(`Take ${src[i]}`, one('out', out, out.length - 1), 1, out.length > 1 && out[out.length - 1] < out[out.length - 2]); }
          return out;
        }),
        lane('Take the smaller front', 'Two pointers', ({ a, b }, step) => {
          const out = []; let i = 0, j = 0;
          while (i < a.length || j < b.length) { out.push(j >= b.length || (i < a.length && a[i] <= b[j]) ? a[i++] : b[j++]); step(`Take ${out[out.length - 1]}`, one('out', out, out.length - 1), 2); }
          return out;
        })
      ]);

    // ---------- trees: a small left leaf and a deep right side, in level order with nulls ----------
    const build = vals => {
      if (!vals.length || vals[0] == null) return null;
      const top = { v: vals[0] }, q = [top];
      for (let i = 1; q.length && i < vals.length;) { const t = q.shift(); for (const side of ['l', 'r']) { if (i < vals.length && vals[i] != null) q.push(t[side] = { v: vals[i] }); i++; } }
      return top;
    };
    const flat = top => { const out = [], q = [top]; while (q.length) { const t = q.shift(); out.push(t ? t.v : null); if (t) q.push(t.l || null, t.r || null); } while (out[out.length - 1] === null) out.pop(); return out; };
    const lopsided = n => {
      const make = (i, m) => (i < m ? { v: 3 + i, l: make(2 * i + 1, m), r: make(2 * i + 2, m) } : null);
      return { root: flat({ v: 1, l: { v: 2 }, r: make(0, n - 2) }) };
    };
    const treeInput = d => `root = [${d.root.map(v => (v == null ? 'null' : v))}] (level by level)`;
    // visit every node with a stack (depth first) or a queue (level by level)
    const visit = (root_, step, queue, fn) => {
      const todo = [[build(root_), 1]], done = [];
      while (todo.length) {
        const [t, d] = queue ? todo.shift() : todo.pop();
        fn(t, d); done.push(t.v);
        step(`Visit ${t.v} (level ${d})`, () => [row(queue ? 'queue' : 'stack', todo.map(x => x[0].v)), row('visited', done, at(done.length - 1))], todo.length + 1);
        for (const k of [t.l, t.r]) if (k) todo.push([k, d + 1]);
      }
    };
    const leftOnly = (root_, step) => { const seen = []; for (let t = build(root_); t; t = t.l) { seen.push(t.v); step(t.l ? `Go left from ${t.v} (the right side is never seen)` : `Stop at ${t.v}`, one('visited', seen, seen.length - 1), 1, !!t.r); } return seen; };
    race('depth', 'tree', 'How tall is the tree?', lopsided, treeInput, 'A very deep tree can overflow recursion; a queue avoids that.', [
      lane('Deep first', 'Stack / recursion', ({ root: r }, step) => { let best = 0; visit(r, step, false, (t, d) => { best = Math.max(best, d); }); return best; }),
      fail('Follow left children', 'One pointer', 'A tree splits. One pointer can only follow one path, and the longest one may be elsewhere.', ({ root: r }, step) => leftOnly(r, step).length),
      lane('Level by level', 'Queue', ({ root: r }, step) => { let best = 0; visit(r, step, true, (t, d) => { best = d; }); return best; })
    ]);
    race('treesum', 'tree', 'Add up every node', lopsided, treeInput, 'Both visit each node once. The stack needs less memory on a wide tree, the queue on a deep one.', [
      lane('Deep first', 'Stack / recursion', ({ root: r }, step) => { let s = 0; visit(r, step, false, t => { s += t.v; }); return s; }),
      fail('Follow left children', 'One pointer', 'Every right branch is missed. A tree needs somewhere to remember the branches still to visit.', ({ root: r }, step) => leftOnly(r, step).reduce((a, b) => a + b, 0)),
      lane('Level by level', 'Queue', ({ root: r }, step) => { let s = 0; visit(r, step, true, t => { s += t.v; }); return s; })
    ]);
    race('leaves', 'tree', 'Count the leaves', lopsided, treeInput, 'Use the queue if you also need to know the level of each leaf.', [
      lane('Deep first', 'Stack / recursion', ({ root: r }, step) => { let c = 0; visit(r, step, false, t => { if (!t.l && !t.r) c++; }); return c; }),
      fail('Count the bottom level', 'Queue, keep last level', 'A leaf is any node without children, on any level, not only the lowest.', ({ root: r }, step) => {
        const levels = []; visit(r, step, true, (t, d) => { (levels[d] = levels[d] || []).push(t.v); });
        const last = levels[levels.length - 1];
        step(`Bottom level has ${last.length}. Leaf 2 higher up was not counted`, () => [row('bottom level', last)], last.length, true);
        return last.length;
      }),
      lane('Level by level', 'Queue', ({ root: r }, step) => { let c = 0; visit(r, step, true, t => { if (!t.l && !t.r) c++; }); return c; })
    ]);
    race('isbst', 'tree', 'Is it a search tree?', n => {
      let t = { v: n, l: { v: 0 } };                       // 0 sits deep on the right side, under parents it should be above
      for (let v = n - 1; v >= 1; v--) t = { v, r: t };
      return { root: flat(t) };
    }, treeInput, 'Reading the tree left to right must give a sorted list; limits find the problem without building it.', [
      lane('Read left to right', 'Array from in-order walk', ({ root: r }, step) => {
        const out = [];
        const go = t => { if (!t) return; go(t.l); out.push(t.v); step(`Read ${t.v}`, one('in order', out, out.length - 1), out.length); go(t.r); };
        go(build(r));
        return out.every((v, i) => !i || out[i - 1] < v);
      }),
      fail('Compare each child with its parent', 'Local check', 'A node must also respect every ancestor above its parent, not just the parent.', ({ root: r }, step) => {
        const go = t => {
          if (!t) return true;
          const ok = (!t.l || t.l.v < t.v) && (!t.r || t.r.v > t.v);
          step(t.l ? `${t.l.v} < ${t.v}: fine for the parent, but it is also under 1, 2, 3…` : `${t.v}: fine`, () => [row('node and children', [t.l ? t.l.v : '–', t.v, t.r ? t.r.v : '–'], at(1))], 1, !!t.l);
          return ok && go(t.l) && go(t.r);
        };
        return go(build(r));
      }),
      lane('Pass limits down', 'Recursion with low and high', ({ root: r }, step) => {
        const go = (t, lo, hi) => { if (!t) return true; step(`${t.v} must be between ${lo} and ${hi}`, () => [row('low, node, high', [lo, t.v, hi], at(1))], 3); return t.v > lo && t.v < hi && go(t.l, lo, t.v) && go(t.r, t.v, hi); };
        return go(build(r), -Infinity, Infinity);
      })
    ]);

    // ---------- graphs ----------
    const gin = d => `n = ${d.n}, roads = ${d.edges.map(e => e.join('-')).join(' ')}` + (d.src != null ? `, from ${d.src} to ${d.dst}` : '');
    const near = (n, edges) => { const g = seq(n, () => []); edges.forEach(([a, b]) => { g[a].push(b); g[b].push(a); }); return g; };
    race('degree', 'graph', 'Busiest town', n => ({ n, edges: seq(n - 1, i => [i + 1, 0]) }), gin,
      'A matrix is worth it only when nearly every town joins every other, or you keep asking "is there a road a–b?".', [
        lane('A table of every pair', 'Adjacency matrix', ({ n, edges }, step) => {
          const m = seq(n, () => new Array(n).fill(0));
          edges.forEach(([a, b]) => { m[a][b] = m[b][a] = 1; step(`Mark ${a}-${b}`, two('town 0', m[0], 'town 1', m[1]), n * n); });
          let best = 0;
          for (let i = 0; i < n; i++) { let c = 0; for (let j = 0; j < n; j++) { c += m[i][j]; step(`Town ${i}: ${c} roads`, one('row ' + i, m[i], j), n * n); } best = Math.max(best, c); }
          return best;
        }, 'def maxDegree(n, edges):\n    m = [[0] * n for _ in range(n)]\n    for a, b in edges:\n        m[a][b] = m[b][a] = 1\n    return max(map(sum, m))\n'),
        fail('Count only the first town', 'Array of counts', 'A road touches two towns. Count it for both ends.', ({ n, edges }, step) => {
          const c = new Array(n).fill(0);
          edges.forEach(([a, b]) => { c[a]++; step(`${a}-${b}: count ${a} only, ${b} is forgotten`, one('count', c, a), n, true); });
          return Math.max(...c);
        }, 'def maxDegree(n, edges):\n    c = [0] * n\n    for a, b in edges:\n        c[a] += 1\n    return max(c)\n'),
        lane('Count both ends', 'Array of counts', ({ n, edges }, step) => {
          const c = new Array(n).fill(0);
          edges.forEach(([a, b]) => { c[a]++; c[b]++; step(`Road ${a}-${b}`, () => [row('count', c, { [a]: 'now', [b]: 'now' })], n); });
          return Math.max(...c);
        }, 'def maxDegree(n, edges):\n    c = [0] * n\n    for a, b in edges:\n        c[a] += 1\n        c[b] += 1\n    return max(c)\n')
      ]);
    race('haspath', 'graph', 'Is there any road?', n => ({ n, edges: seq(n - 1, i => [i, i + 1]), src: 0, dst: n - 1 }), gin,
      'Asking many times while roads keep being added? Union-find. One question only? Either walk is fine.', [
        lane('Go deep', 'Neighbour list + stack', ({ n, edges, src, dst }, step) => {
          const g = near(n, edges), todo = [src], seen = new Set([src]);
          while (todo.length) { const x = todo.pop(); step(`At town ${x}`, two('stack', todo, 'seen', [...seen]), seen.size); if (x === dst) return true; for (const y of g[x]) if (!seen.has(y)) { seen.add(y); todo.push(y); } }
          return false;
        }, 'def hasPath(n, edges, src, dst):\n    g = [[] for _ in range(n)]\n    for a, b in edges:\n        g[a].append(b)\n        g[b].append(a)\n    todo, seen = [src], {src}\n    while todo:\n        x = todo.pop()\n        for y in g[x]:\n            if y not in seen:\n                seen.add(y)\n                todo.append(y)\n    return dst in seen\n'),
        fail('Look for a direct road', 'Set of roads', 'A route can go through other towns. You have to walk the graph, not just look up one pair.', ({ edges, src, dst }, step) => {
          const has = edges.some(([a, b]) => (a === src && b === dst) || (a === dst && b === src));
          step(`No single road ${src}-${dst}, so it gives up`, () => [row('roads', edges.map(e => e.join('-')))], edges.length, true);
          return has;
        }, 'def hasPath(n, edges, src, dst):\n    return src == dst or [src, dst] in edges or [dst, src] in edges\n'),
        lane('Join the groups', 'Union-find', ({ n, edges, src, dst }, step) => {
          const p = seq(n, i => i), find = x => { while (p[x] !== x) x = p[x] = p[p[x]]; return x; };
          edges.forEach(([a, b]) => { p[find(a)] = find(b); step(`Join ${a} and ${b}`, one('parent', p, a), n); });
          return find(src) === find(dst);
        }, 'def hasPath(n, edges, src, dst):\n    p = list(range(n))\n    def find(x):\n        while p[x] != x:\n            p[x] = p[p[x]]\n            x = p[x]\n        return x\n    for a, b in edges:\n        p[find(a)] = find(b)\n    return find(src) == find(dst)\n')
      ]);
    race('islands', 'graph', 'How many kingdoms?', n => ({ n, edges: [[0, 1], [1, 2], [2, 0]] }), gin,
      'If roads arrive one at a time and you need the count after each, union-find updates it instantly.', [
        lane('Walk from each unseen town', 'Neighbour list + stack', ({ n, edges }, step) => {
          const g = near(n, edges), seen = new Set(); let c = 0;
          for (let s = 0; s < n; s++) {
            if (seen.has(s)) continue;
            c++; const todo = [s]; seen.add(s);
            while (todo.length) { const x = todo.pop(); step(`Kingdom ${c}: town ${x}`, two('stack', todo, 'seen', [...seen]), seen.size); for (const y of g[x]) if (!seen.has(y)) { seen.add(y); todo.push(y); } }
          }
          return c;
        }, 'def countComponents(n, edges):\n    g = [[] for _ in range(n)]\n    for a, b in edges:\n        g[a].append(b)\n        g[b].append(a)\n    seen, count = set(), 0\n    for s in range(n):\n        if s not in seen:\n            count += 1\n            todo = [s]\n            seen.add(s)\n            while todo:\n                for y in g[todo.pop()]:\n                    if y not in seen:\n                        seen.add(y)\n                        todo.append(y)\n    return count\n'),
        fail('Towns minus roads', 'One counter', 'A road inside a group that is already joined does not merge anything, so a loop breaks this.', ({ n, edges }, step) => {
          let c = n;
          edges.forEach(([a, b], i) => { c--; step(`Road ${a}-${b}: count ${c}`, one('count', [c], 0), 1, i === 2); });
          return c;
        }, 'def countComponents(n, edges):\n    return n - len(edges)\n'),
        lane('Join the groups', 'Union-find', ({ n, edges }, step) => {
          const p = seq(n, i => i), find = x => { while (p[x] !== x) x = p[x] = p[p[x]]; return x; }; let c = n;
          for (let i = 0; i < n; i++) step(`Town ${i} starts alone`, one('parent', p, i), n);
          edges.forEach(([a, b]) => { const x = find(a), y = find(b); if (x !== y) { p[x] = y; c--; } step(`Road ${a}-${b}: ${c} kingdoms`, one('parent', p, a), n); });
          return c;
        }, 'def countComponents(n, edges):\n    p = list(range(n))\n    def find(x):\n        while p[x] != x:\n            p[x] = p[p[x]]\n            x = p[x]\n        return x\n    count = n\n    for a, b in edges:\n        x, y = find(a), find(b)\n        if x != y:\n            p[x] = y\n            count -= 1\n    return count\n')
      ]);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = extend;
  else extend(root.DSARaceData);
})(this);
