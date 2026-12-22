/* levels.js — the quest map. Every level has small tests (right answer?) and one large input with a step budget
   (fast enough?). Reference solutions live in tests/levels.test.js, which proves each test and budget. */
(function (root) {
  'use strict';
  const TYPES = {
    'int[]': { cpp: 'vector<int>', java: 'int[]', py: 'List[int]' },
    int: { cpp: 'int', java: 'int', py: 'int' },
    str: { cpp: 'string', java: 'String', py: 'str' },
    bool: { cpp: 'bool', java: 'boolean', py: 'bool' }
  };
  const EMPTY = {
    'int[]': { cpp: '{}', java: 'new int[]{}', py: '[]' }, int: { cpp: '0', java: '0', py: '0' },
    str: { cpp: '""', java: '""', py: '""' }, bool: { cpp: 'false', java: 'false', py: 'False' }
  };
  function starter(l, lang) {
    const t = x => TYPES[x][lang];
    if (lang === 'cpp') return `class Solution {\npublic:\n    ${t(l.ret)} ${l.fn}(${l.params.map(([n, x]) => t(x) + (x === 'int[]' ? '&' : '') + ' ' + n).join(', ')}) {\n        // your code here\n        return ${EMPTY[l.ret].cpp};\n    }\n};\n`;
    if (lang === 'java') return `class Solution {\n    public ${t(l.ret)} ${l.fn}(${l.params.map(([n, x]) => t(x) + ' ' + n).join(', ')}) {\n        // your code here\n        return ${EMPTY[l.ret].java};\n    }\n}\n`;
    return `class Solution:\n    def ${l.fn}(self, ${l.params.map(([n, x]) => n + ': ' + t(x)).join(', ')}) -> ${t(l.ret)}:\n        # your code here\n        return ${EMPTY[l.ret].py}\n`;
  }

  const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const L = (id, title, diff, fn, params, ret, story, tests, big, budget, hint) => ({ id, title, diff, fn, params, ret, story, tests, big, budget, hint });
  const A = [['nums', 'int[]']], S = [['s', 'str']], AT = [['nums', 'int[]'], ['target', 'int']];

  const WORLDS = [
    { name: 'Array Village', levels: [
      L('sum', 'Count the Coins', 'Easy', 'sumAll', A, 'int', 'Every villager left some coins on the table. Return the total of <code>nums</code>.',
        [[[[1, 2, 3, 4]], 10], [[[5]], 5], [[[-2, 2, -7]], -7], [[[10, 20, 30]], 60]], () => [seq(400, i => i % 9)], 1500, 'Keep one running total while you walk the array once.'),
      L('max', 'Find the Chief', 'Easy', 'findMax', A, 'int', 'The tallest villager becomes chief. Return the largest value in <code>nums</code>.',
        [[[[3, 9, 2]], 9], [[[-5, -1, -9]], -1], [[[7]], 7], [[[1, 2, 3, 4, 5]], 5]], () => [seq(400, i => (i * 37) % 101)], 1700, 'Start with the first value, not with 0: every number may be negative.'),
      L('twosum', 'Twin Keys', 'Easy', 'twoSum', AT, 'int[]', 'Two keys open the gate together. Return the indices <code>[i, j]</code> (i &lt; j) of the two numbers that add up to <code>target</code>. Exactly one pair works.',
        [[[[2, 7, 11, 15], 9], [0, 1]], [[[3, 2, 4], 6], [1, 2]], [[[3, 3], 6], [0, 1]], [[[5, 3, 8, 1, 6, 4], 10], [4, 5]]], () => [seq(600, i => i), 1197], 6000, 'Remember what you have seen: map each value to its index and look for target - value.'),
      L('kadane', 'Boss: Treasure Streak', 'Medium', 'maxSubArray', A, 'int', 'The dragon lets you take one unbroken stretch of chests. Some are cursed (negative). Return the largest possible sum of a non-empty contiguous subarray.',
        [[[[-2, 1, -3, 4, -1, 2, 1, -5, 4]], 6], [[[1]], 1], [[[5, 4, -1, 7, 8]], 23], [[[-3, -1, -2]], -1]], () => [seq(600, i => (i % 7) - 3)], 5000, 'At each chest decide: extend the previous stretch, or start again here.') ] },
    { name: 'String Forest', levels: [
      L('reverse', 'Mirror Lake', 'Easy', 'reverse', S, 'str', 'The lake shows every word backwards. Return <code>s</code> reversed.',
        [[['hello'], 'olleh'], [['a'], 'a'], [['ab'], 'ba'], [['level up'], 'pu level']], () => ['ab'.repeat(200)], 1800, 'Walk from the last character to the first.'),
      L('palin', 'Echo Cave', 'Easy', 'isPalindrome', S, 'bool', 'A magic word reads the same both ways. Return true if <code>s</code> is a palindrome.',
        [[['madam'], true], [['abca'], false], [['a'], true], [['abba'], true], [['ab'], false]], () => ['a'.repeat(600)], 2500, 'Two pointers: one from each end, moving inwards.'),
      L('unique', 'The Lone Owl', 'Easy', 'firstUnique', S, 'int', 'Find the first character that appears only once in <code>s</code> and return its index, or -1.',
        [[['leetcode'], 0], [['loveleetcode'], 2], [['aabb'], -1], [['z'], 0]], () => ['ab'.repeat(300) + 'c'], 6000, 'Count every character first, then walk the string again.'),
      L('longest', 'Boss: Vine Without Knots', 'Medium', 'longestUnique', S, 'int', 'Cut the longest piece of vine with no repeated leaf. Return the length of the longest substring of <code>s</code> without repeating characters.',
        [[['abcabcbb'], 3], [['bbbbb'], 1], [['pwwkew'], 3], [[''], 0], [['dvdf'], 3]], () => ['abcdefghijklmnopqrstuvwxyz'.repeat(20)], 6000, 'Sliding window: remember where each character was last seen and jump the left edge past it.') ] },
    { name: 'Search Caves', levels: [
      L('bsearch', 'Lantern Halving', 'Easy', 'search', AT, 'int', 'The tunnel is sorted. Return the index of <code>target</code> in <code>nums</code>, or -1. Your lantern only lasts a few looks.',
        [[[[1, 3, 5, 7, 9, 11], 7], 3], [[[1, 3, 5], 2], -1], [[[4], 4], 0], [[[1, 2, 3, 4, 5], 1], 0]], () => [seq(1000, i => i), 999], 80, 'Look at the middle and throw away the half that cannot hold the target.'),
      L('insert', 'Where Does It Fit?', 'Easy', 'searchInsert', AT, 'int', 'Return the index where <code>target</code> is, or where it should be inserted to keep the array sorted.',
        [[[[1, 3, 5, 6], 5], 2], [[[1, 3, 5, 6], 2], 1], [[[1, 3, 5, 6], 7], 4], [[[1, 3, 5, 6], 0], 0]], () => [seq(1000, i => 2 * i), 1999], 80, 'Binary search: where does the left pointer end up?'),
      L('count', 'Twin Footprints', 'Medium', 'countOf', AT, 'int', 'The array is sorted. Return how many times <code>target</code> appears, faster than walking past every print.',
        [[[[1, 2, 2, 2, 3], 2], 3], [[[1, 1, 1], 1], 3], [[[1, 3, 5], 4], 0], [[[5], 5], 1]], () => [seq(1000, i => Math.floor(i / 500)), 0], 150, 'Binary search twice: first position of target, then first position after it.'),
      L('rotated', 'Boss: The Spinning Floor', 'Medium', 'findMin', A, 'int', 'A sorted array of distinct numbers was rotated. Return the smallest value.',
        [[[[3, 4, 5, 1, 2]], 1], [[[4, 5, 6, 7, 0, 1, 2]], 0], [[[11, 13, 15, 17]], 11], [[[2, 1]], 1]], () => [seq(1000, i => (i + 700) % 1000)], 80, 'Compare the middle with the right end to know which side holds the drop.') ] },
    { name: 'Stack Tower', levels: [
      L('parens', 'Locked Doors', 'Easy', 'isValid', S, 'bool', 'Each door <code>( [ {</code> must be closed by its own kind, in the right order. Return true if <code>s</code> is valid.',
        [[['()[]{}'], true], [['(]'], false], [['([)]'], false], [['{[]}'], true], [['(('], false]], () => ['('.repeat(300) + ')'.repeat(300)], 4000, 'Push openers. A closer must match the top of the stack.'),
      L('greater', 'Taller Ahead', 'Medium', 'nextGreater', A, 'int[]', 'For each floor, find the next value to the right that is greater. Use -1 if there is none.',
        [[[[2, 1, 2, 4, 3]], [4, 2, 4, -1, -1]], [[[1, 2, 3]], [2, 3, -1]], [[[3, 2, 1]], [-1, -1, -1]]], () => [seq(600, i => 600 - i)], 6000, 'Keep a stack of indices still waiting for a bigger value.'),
      L('temps', 'Warmer Days', 'Medium', 'dailyTemperatures', A, 'int[]', 'For each day, how many days must you wait for a warmer one? Use 0 if it never comes.',
        [[[[73, 74, 75, 71, 69, 72, 76, 73]], [1, 1, 4, 2, 1, 1, 0, 0]], [[[30, 40, 50]], [1, 1, 0]], [[[60, 50, 40]], [0, 0, 0]]], () => [seq(600, i => 600 - i)], 6000, 'A monotonic stack: pop every colder day when a warmer one arrives.'),
      L('histogram', 'Boss: The Great Wall', 'Hard', 'largestRectangle', A, 'int', 'Bars of width 1 form a wall. Return the area of the largest rectangle that fits inside it.',
        [[[[2, 1, 5, 6, 2, 3]], 10], [[[2, 4]], 4], [[[1]], 1], [[[3, 3, 3]], 9]], () => [seq(600, i => i + 1)], 9000, 'When a bar is shorter than the stack top, the top can stretch no further right: score it.') ] },
    { name: 'DP Castle', levels: [
      L('stairs', 'Castle Stairs', 'Easy', 'climbStairs', [['n', 'int']], 'int', 'You climb 1 or 2 steps at a time. In how many ways can you reach step <code>n</code>?',
        [[[2], 2], [[3], 3], [[5], 8], [[1], 1], [[10], 89]], () => [40], 600, 'ways(n) = ways(n-1) + ways(n-2). Do not recompute them.'),
      L('robber', 'Quiet Thief', 'Medium', 'rob', A, 'int', 'You may not rob two neighbouring rooms. Return the most gold you can take.',
        [[[[1, 2, 3, 1]], 4], [[[2, 7, 9, 3, 1]], 12], [[[5]], 5], [[[2, 1, 1, 2]], 4]], () => [seq(200, i => i % 10)], 2500, 'For each room: skip it, or take it plus the best up to two rooms back.'),
      L('coins', 'Royal Mint', 'Medium', 'coinChange', [['coins', 'int[]'], ['amount', 'int']], 'int', 'Return the fewest coins that make <code>amount</code> (each coin can be used again), or -1.',
        [[[[1, 2, 5], 11], 3], [[[2], 3], -1], [[[1], 0], 0], [[[1, 3, 4], 6], 2]], () => [[1, 7, 10], 400], 9000, 'best[a] = 1 + min(best[a - coin]). Build it from 0 upwards.'),
      L('lis', 'Boss: The Rising Banner', 'Hard', 'lengthOfLIS', A, 'int', 'Return the length of the longest strictly increasing subsequence.',
        [[[[10, 9, 2, 5, 3, 7, 101, 18]], 4], [[[0, 1, 0, 3, 2, 3]], 4], [[[7, 7, 7]], 1], [[[4]], 1]], () => [seq(600, i => i)], 40000, 'Keep the smallest tail for each length, and binary search where the new value goes.') ] }
  ];
  WORLDS.forEach((w, wi) => w.levels.forEach((l, i) => Object.assign(l, { world: wi, index: i, boss: i === w.levels.length - 1 })));

  const api = { WORLDS, ALL: WORLDS.flatMap(w => w.levels), starter };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DSALevels = api;
})(this);
