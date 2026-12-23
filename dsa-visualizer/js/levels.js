/* levels.js — the quest map. Every level has small tests (right answer?) and one large input with a step budget
   (fast enough?). Reference solutions live in tests/levels.test.js, which proves each test and budget. */
(function (root) {
  'use strict';
  const TYPES = {
    'int[]': { cpp: 'vector<int>', java: 'int[]', py: 'List[int]' },
    int: { cpp: 'int', java: 'int', py: 'int' },
    str: { cpp: 'string', java: 'String', py: 'str' },
    bool: { cpp: 'bool', java: 'boolean', py: 'bool' },
    'int[][]': { cpp: 'vector<vector<int>>', java: 'int[][]', py: 'List[List[int]]' },
    'str[]': { cpp: 'vector<string>', java: 'String[]', py: 'List[str]' },
    list: { cpp: 'ListNode*', java: 'ListNode', py: 'Optional[ListNode]' },
    tree: { cpp: 'TreeNode*', java: 'TreeNode', py: 'Optional[TreeNode]' }
  };
  const EMPTY = {
    'int[][]': { cpp: '{}', java: 'new int[][]{}', py: '[]' },
    'int[]': { cpp: '{}', java: 'new int[]{}', py: '[]' }, int: { cpp: '0', java: '0', py: '0' },
    str: { cpp: '""', java: '""', py: '""' }, bool: { cpp: 'false', java: 'false', py: 'False' },
    list: { cpp: 'nullptr', java: 'null', py: 'None' }, tree: { cpp: 'nullptr', java: 'null', py: 'None' }
  };
  function starter(l, lang) {
    const t = x => TYPES[x][lang];
    if (lang === 'cpp') return `class Solution {\npublic:\n    ${t(l.ret)} ${l.fn}(${l.params.map(([n, x]) => t(x) + (x.endsWith('[]') ? '&' : '') + ' ' + n).join(', ')}) {\n        // your code here\n        return ${EMPTY[l.ret].cpp};\n    }\n};\n`;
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
  // ---- linked lists, trees, graphs ----
  const H = [['head', 'list']], T = [['root', 'tree']], Gr = [['n', 'int'], ['edges', 'int[][]']], Path = [...Gr, ['src', 'int'], ['dst', 'int']];
  const chain = n => seq(n - 1, i => [i, i + 1]);
  const bst = n => { const out = [], todo = [[1, n]]; for (let i = 0; i < todo.length; i++) { const [lo, hi] = todo[i], mid = (lo + hi) >> 1; out.push(mid); if (lo < mid) todo.push([lo, mid - 1]); if (mid < hi) todo.push([mid + 1, hi]); } return out; };
  const full = seq(511, i => i % 10);

  WORLDS.push(
    { name: 'Chain Bridge', levels: [
      L('listsum', 'Count the Links', 'Easy', 'listSum', H, 'int', 'Each plank of the chain bridge carries a number. Return the total of the linked list <code>head</code>.',
        [[[[1, 2, 3]], 6], [[[7]], 7], [[[-1, 4, -3]], 0], [[[]], 0]], () => [seq(400, i => i % 9)], 2000, 'Move a pointer to the next node until there is none.'),
      L('revlist', 'Walk It Backwards', 'Easy', 'reverseList', H, 'list', 'Turn the bridge around. Return the head of the reversed linked list. The list has at least one node.',
        [[[[1, 2, 3, 4, 5]], [5, 4, 3, 2, 1]], [[[1, 2]], [2, 1]], [[[9]], [9]]], () => [seq(400, i => i)], 3000, 'Keep the previous node. Point the current one back at it, then step forward.'),
      L('middle', 'Halfway Stone', 'Easy', 'middleValue', H, 'int', 'Return the value of the middle node. With two middles, take the second. The list has at least one node.',
        [[[[1, 2, 3, 4, 5]], 3], [[[1, 2, 3, 4]], 3], [[[8]], 8], [[[5, 6]], 6]], () => [seq(400, i => i)], 1500, 'One pointer moves one step, the other two. Where is the slow one when the fast one finishes?'),
      L('merge', 'Boss: Two Bridges, One', 'Medium', 'mergeLists', [['a', 'list'], ['b', 'list']], 'list', 'Join two sorted linked lists into one sorted list. At least one of them has a node.',
        [[[[1, 2, 4], [1, 3, 4]], [1, 1, 2, 3, 4, 4]], [[[], [0]], [0]], [[[5], [1, 2]], [1, 2, 5]], [[[1, 3], []], [1, 3]]], () => [seq(300, i => 2 * i), seq(300, i => 2 * i + 1)], 6000, 'Start with a dummy node and always attach the smaller of the two heads.') ] },
    { name: 'Tree Grove', levels: [
      L('depth', 'Tallest Tree', 'Easy', 'maxDepth', T, 'int', 'Return the number of nodes on the longest path from the root down to a leaf.',
        [[[[3, 9, 20, null, null, 15, 7]], 3], [[[1, null, 2]], 2], [[[]], 0], [[[1]], 1]], () => [full], 5000, 'The depth of a node is 1 plus the deeper of its two children.'),
      L('treesum', 'Fruit Harvest', 'Easy', 'treeSum', T, 'int', 'Every node holds some fruit. Return the total for the whole tree.',
        [[[[1, 2, 3]], 6], [[[5, null, 7]], 12], [[[]], 0], [[[4, -4, 1, 2]], 3]], () => [full], 5000, 'Sum of a tree = its value + sum of the left + sum of the right.'),
      L('leaves', 'Count the Leaves', 'Easy', 'countLeaves', T, 'int', 'A leaf is a node with no children. Return how many leaves the tree has.',
        [[[[1, 2, 3]], 2], [[[1, null, 2]], 1], [[[]], 0], [[[1, 2, 3, 4, 5]], 3]], () => [full], 5000, 'An empty spot counts 0; a node with no children counts 1.'),
      L('isbst', 'Boss: The Ordered Grove', 'Medium', 'isValidBST', T, 'bool', 'Return true if the tree is a valid binary search tree: everything on the left is smaller, everything on the right is bigger, at every node.',
        [[[[2, 1, 3]], true], [[[5, 1, 4, null, null, 3, 6]], false], [[[5, 4, 6, null, null, 3, 7]], false], [[[1, 1]], false], [[[1]], true]], () => [bst(511)], 6000, 'Checking only the two children is not enough. Pass down the range each node is allowed to be in.') ] },
    { name: 'Graph Kingdom', levels: [
      L('degree', 'Busiest Crossroads', 'Easy', 'maxDegree', Gr, 'int', 'Towns <code>0..n-1</code> are joined by two-way roads <code>edges</code>. Return the largest number of roads meeting at one town.',
        [[[4, [[0, 1], [0, 2], [0, 3]]], 3], [[3, [[0, 1], [1, 2]]], 2], [[2, []], 0], [[3, [[0, 1], [1, 2], [2, 0]]], 2]], () => [300, chain(300)], 4000, 'One counter per town. Each road adds one to both of its ends.'),
      L('haspath', 'Is There a Road?', 'Easy', 'hasPath', Path, 'bool', 'Return true if you can travel from <code>src</code> to <code>dst</code> along the two-way roads.',
        [[[3, [[0, 1], [1, 2]], 0, 2], true], [[4, [[0, 1], [2, 3]], 0, 3], false], [[1, [], 0, 0], true], [[5, [[4, 3], [3, 2], [2, 0]], 0, 4], true]], () => [300, chain(300), 0, 299], 15000, 'Build a neighbour list, then walk it with a stack or queue and mark what you visited.'),
      L('islands', 'Lost Kingdoms', 'Medium', 'countComponents', Gr, 'int', 'Towns connected by roads form one kingdom. Return how many kingdoms there are.',
        [[[5, [[0, 1], [1, 2], [3, 4]]], 2], [[4, []], 4], [[3, [[0, 1], [1, 2], [0, 2]]], 1], [[6, [[0, 5], [1, 4]]], 4]], () => [300, seq(150, i => [2 * i, 2 * i + 1])], 15000, 'Start a new walk from every town you have not visited yet.'),
      L('shortest', 'Boss: The Royal Messenger', 'Medium', 'shortestPath', Path, 'int', 'Return the fewest roads from <code>src</code> to <code>dst</code>, or -1 if there is no way.',
        [[[4, [[0, 1], [1, 2], [2, 3], [0, 3]], 0, 3], 1], [[5, [[0, 1], [1, 2], [2, 3], [3, 4]], 0, 4], 4], [[3, [[0, 1]], 0, 2], -1], [[2, [[0, 1]], 1, 1], 0]], () => [300, chain(300), 0, 299], 15000, 'Breadth-first search visits towns in order of distance.') ] }
  );
  const extra = (typeof module !== 'undefined' && module.exports ? require('./levels-more.js') : root.DSALevelsMore)({ L, seq });
  WORLDS.push(...extra.worlds);
  // hint 2 (the approach), hint 3 (an outline) and the time the intended solution takes
  const MORE = {
    sum: ['O(n)', 'One variable is enough. Visit every value exactly once and add it on.', 'total = 0\nfor each x in nums: total += x\nreturn total'],
    max: ['O(n)', 'Carry the best value seen so far and replace it whenever you meet a bigger one.', 'best = nums[0]\nfor each x in nums: best = max(best, x)\nreturn best'],
    twosum: ['O(n)', 'For each value there is only one partner. A hash map finds an earlier partner instantly.', 'seen = empty map\nfor i, x: if target - x in seen: return [seen[target - x], i]\n  seen[x] = i'],
    kadane: ['O(n)', 'A stretch with a negative sum never helps what comes after it, so drop it.', 'cur = best = nums[0]\nfor x in the rest: cur = max(x, cur + x); best = max(best, cur)\nreturn best'],
    reverse: ['O(n)', 'Collect the characters from the end, or swap the two ends and move inwards.', 'i = 0, j = last\nwhile i < j: swap s[i], s[j]; i++; j--\nreturn s'],
    palin: ['O(n)', 'Compare mirrored characters and stop at the first mismatch.', 'i = 0, j = last\nwhile i < j: if s[i] != s[j]: return false; i++; j--\nreturn true'],
    unique: ['O(n)', 'Two passes: one to count, one to find the first count of 1.', 'count = map of character -> times\nfor i, c in s: if count[c] == 1: return i\nreturn -1'],
    longest: ['O(n)', 'Keep a window with no repeats. A repeat moves its left edge just past the earlier copy.', 'left = 0, last = map\nfor i, c: if c in last and last[c] >= left: left = last[c] + 1\n  last[c] = i; best = max(best, i - left + 1)'],
    bsearch: ['O(log n)', 'Keep a low and a high index. Every look halves the range.', 'lo = 0, hi = last\nwhile lo <= hi: mid = (lo + hi) / 2\n  equal: return mid; smaller: lo = mid + 1; else hi = mid - 1\nreturn -1'],
    insert: ['O(log n)', 'Find the first position whose value is not smaller than target.', 'lo = 0, hi = n\nwhile lo < hi: mid = (lo + hi) / 2\n  if nums[mid] < target: lo = mid + 1 else hi = mid\nreturn lo'],
    count: ['O(log n)', 'Write one helper: the first index with a value >= x. Use it twice.', 'first(x) = binary search for the first index with nums[i] >= x\nreturn first(target + 1) - first(target)'],
    rotated: ['O(log n)', 'If the middle is bigger than the right end, the smallest is to its right.', 'lo = 0, hi = last\nwhile lo < hi: mid = (lo + hi) / 2\n  if nums[mid] > nums[hi]: lo = mid + 1 else hi = mid\nreturn nums[lo]'],
    parens: ['O(n)', 'The most recent open door must close first: that is exactly a stack.', 'for c in s: opener: push it\n  closer: if the stack is empty or pop() does not match: return false\nreturn stack is empty'],
    greater: ['O(n)', 'When a value arrives, it answers every smaller value still waiting.', 'answer = all -1, stack of indices\nfor i, x: while stack and nums[top] < x: answer[pop()] = x\n  push i'],
    temps: ['O(n)', 'Same as waiting for a bigger value, but record the distance.', 'answer = all 0, stack of indices\nfor i, t: while stack and temp[top] < t: j = pop(); answer[j] = i - j\n  push i'],
    histogram: ['O(n)', 'Keep bars in rising height. Popping a bar fixes both its left and right limits.', 'for i up to n (height 0 at n): while stack and h[top] >= h[i]:\n  height = h[pop()]; width = i - (top + 1 if stack else 0)\n  best = max(best, height * width)\n  push i'],
    stairs: ['O(n)', 'Only the previous two answers matter, so keep two variables.', 'a = 1, b = 1\nrepeat n - 1 times: a, b = b, a + b\nreturn b'],
    robber: ['O(n)', 'Track the best total with and without using the latest room.', 'take = 0, skip = 0\nfor x: take, skip = skip + x, max(skip, take)\nreturn max(take, skip)'],
    coins: ['O(amount × coins)', 'Solve every smaller amount first; each one tries all coins.', 'best[0] = 0, others = infinity\nfor a in 1..amount: for c in coins: if c <= a: best[a] = min(best[a], best[a - c] + 1)\nreturn best[amount] or -1'],
    lis: ['O(n log n)', 'tails[k] is the smallest value that can end a rising run of length k + 1.', 'tails = empty\nfor x: i = first index with tails[i] >= x\n  if none: append x else tails[i] = x\nreturn length of tails'],
    listsum: ['O(n)', 'Walk from head, adding each value, until the pointer is empty.', 'total = 0\nwhile node: total += node.val; node = node.next\nreturn total'],
    revlist: ['O(n)', 'Flip one arrow at a time and remember the next node before you do.', 'prev = none\nwhile node: next = node.next; node.next = prev; prev = node; node = next\nreturn prev'],
    middle: ['O(n)', 'A slow and a fast pointer start together at the head.', 'slow = fast = head\nwhile fast and fast.next: slow = slow.next; fast = fast.next.next\nreturn slow.val'],
    merge: ['O(n)', 'Build the answer behind a dummy node, then attach whatever is left over.', 'dummy, tail = new node\nwhile a and b: attach the smaller, advance it and tail\ntail.next = a or b\nreturn dummy.next'],
    depth: ['O(n)', 'Ask each child for its depth and take the larger one.', 'depth(node): if none: return 0\nreturn 1 + max(depth(left), depth(right))'],
    treesum: ['O(n)', 'Let recursion add up both sides.', 'sum(node): if none: return 0\nreturn node.val + sum(left) + sum(right)'],
    leaves: ['O(n)', 'Three cases: nothing, a leaf, or a node with children.', 'count(node): if none: return 0\nif no left and no right: return 1\nreturn count(left) + count(right)'],
    isbst: ['O(n)', 'Each node must lie strictly between a lower and an upper limit set by its ancestors.', 'ok(node, lo, hi): if none: return true\nif val <= lo or val >= hi: return false\nreturn ok(left, lo, val) and ok(right, val, hi)'],
    degree: ['O(n + e)', 'Count how often each town appears in the road list.', 'deg = n zeros\nfor [a, b] in edges: deg[a]++; deg[b]++\nreturn largest of deg'],
    haspath: ['O(n + e)', 'Search outwards from src and see whether dst is ever reached.', 'build neighbour lists\nstack = [src]; seen = {src}\nwhile stack: x = pop(); push every unseen neighbour\nreturn dst in seen'],
    islands: ['O(n + e)', 'Each new search from an unvisited town finds one whole kingdom.', 'build neighbour lists, count = 0\nfor t in towns: if unseen: count++; walk from t, marking all\nreturn count'],
    shortest: ['O(n + e)', 'Visit in rings: all towns 1 road away, then 2, and so on.', 'dist[src] = 0; queue = [src]\nwhile queue: x = take front\n  for y next to x: if no dist: dist[y] = dist[x] + 1; add y\nreturn dist[dst] or -1']
  };
  Object.assign(MORE, extra.more);
  const GRAPH_TIMES = ['O(n)', 'O(n + e)', 'O(n × e)', 'O(n²)'], COIN_TIMES = ['O(amount)', 'O(amount × coins)', 'O(coins^amount)', 'O(coins × log amount)'];
  WORLDS.forEach((w, wi) => w.levels.forEach((l, i) => {
    const [time, approach, outline, times] = MORE[l.id];
    Object.assign(l, { world: wi, index: i, race: w.race && l.id !== w.race ? w.race : '', boss: i === w.levels.length - 1, approach, outline, time,
      times: times || (time === 'O(n + e)' ? GRAPH_TIMES : l.id === 'coins' ? COIN_TIMES : ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n²)']) });
  }));

  const api = { WORLDS, ALL: WORLDS.flatMap(w => w.levels), starter };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DSALevels = api;
})(this);
