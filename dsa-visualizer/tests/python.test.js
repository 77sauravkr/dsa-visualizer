// Python solutions: traced with sys.settrace, same step format as C++ / Java.
const test = require('node:test');
const assert = require('node:assert');
const { runLang } = require('./harness.js');

const CASES = [
  ['two sum (class Solution, annotations)', `class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        for i in range(len(nums)):
            for j in range(i + 1, len(nums)):
                if nums[i] + nums[j] == target:
                    return [i, j]
        return []`, 'twoSum', ['[5,3,8,1,6,4]', '10'], [4, 5]],
  ['plain function on a string', 'def rev(s):\n    return s[::-1]', 'rev', ['"hello"'], 'olleh'],
  ['recursion', 'def fib(n):\n    return n if n < 2 else fib(n-1) + fib(n-2)', 'fib', ['10'], 55],
  ['memo kept at module level', 'memo = {}\ndef fib(n):\n    if n < 2: return n\n    if n in memo: return memo[n]\n    memo[n] = fib(n-1) + fib(n-2)\n    return memo[n]', 'fib', ['30'], 832040],
  ['linked list (ListNode built from the annotation)', `class Solution:
    def reverseList(self, head: Optional[ListNode]) -> Optional[ListNode]:
        prev = None
        while head:
            nxt = head.next
            head.next = prev
            prev = head
            head = nxt
        return prev`, 'reverseList', ['[1,2,3,4]'], [4, 3, 2, 1]],
  ['binary tree', `class Solution:
    def maxDepth(self, root: Optional[TreeNode]) -> int:
        if not root: return 0
        return 1 + max(self.maxDepth(root.left), self.maxDepth(root.right))`, 'maxDepth', ['[3,9,20,null,null,15,7]'], 3],
  ['in place, returns None', 'class Solution:\n    def rotate(self, nums: List[int], k: int) -> None:\n        k %= len(nums)\n        nums[:] = nums[-k:] + nums[:-k]', 'rotate', ['[1,2,3,4,5]', '2'], [4, 5, 1, 2, 3]],
  ['class design (LRU)', `class LRUCache:
    def __init__(self, capacity: int):
        self.cap = capacity
        self.d = collections.OrderedDict()
    def get(self, key: int) -> int:
        if key not in self.d: return -1
        self.d.move_to_end(key)
        return self.d[key]
    def put(self, key: int, value: int) -> None:
        if key in self.d: self.d.move_to_end(key)
        self.d[key] = value
        if len(self.d) > self.cap: self.d.popitem(last=False)`, 'LRUCache',
    ['["LRUCache","put","put","get","put","get","put","get","get","get"]', '[[2],[1,1],[2,2],[1],[3,3],[2],[4,4],[1],[3],[4]]'], [null, null, null, 1, null, -1, null, -1, 3, 4]]
];

for (const [name, code, entry, args, want] of CASES) {
  test(`python / ${name}`, { timeout: 60000 }, async () => {
    const r = await runLang('py', code, entry, args);
    assert.strictEqual(r.error, null, r.error && r.error.message);
    assert.deepStrictEqual(r.value, want);
    assert.ok(r.steps.length > 0 && r.stats.steps > 0, 'no steps recorded');
  });
}

test('python / a runtime error is reported with its line', async () => {
  const r = await runLang('py', 'def f(x):\n    return 1 // x', 'f', ['0']);
  assert.ok(r.error && /ZeroDivisionError/.test(r.error.message) && /line 2/.test(r.error.message), JSON.stringify(r.error));
});

test('python / an endless loop stops at the step limit', async () => {
  const r = await runLang('py', 'def f(x):\n    while True:\n        x += 1', 'f', ['0'], { maxOps: 20000 });
  assert.ok(r.error && r.error.limit, JSON.stringify(r.error));
});

test('python / steps carry variables, the call stack and the active line', async () => {
  const r = await runLang('py', 'def f(a):\n    s = 0\n    for x in a:\n        s += x\n    return s', 'f', ['[1,2,3]']);
  const lineSteps = r.steps.filter(s => s.k === 'l');
  assert.ok(lineSteps.length >= 7);
  assert.ok(lineSteps.every(s => s.line >= 1 && s.stack.length === 1 && 'a' in s.vars));
  assert.strictEqual(r.steps[r.steps.length - 1].k, 'r');
});
