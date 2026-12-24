// Library sorts are counted as n log n comparisons, so a solution that sorts fits O(n log n), not O(n).
const test = require('node:test');
const assert = require('node:assert');
const exec = require('../../helper/lib/exec.js');
const C = require('../js/complexity.js');

const gen = n => [Array.from({ length: n }, (_, i) => (i * 7919 + 13) % 1000)];
const CASES = [
  ['cpp', 'sort(v.begin(), v.end())', 'class Solution{public: int f(vector<int>& a){ sort(a.begin(), a.end()); return a[0]; }};'],
  ['cpp', 'std::sort on a C array', 'class Solution{public: int f(vector<int>& a){ int n=a.size(); int b[2000]; for(int i=0;i<n;i++) b[i]=a[i]; std::sort(b, b+n); return b[0]; }};'],
  ['cpp', 'stable_sort with a comparator', 'class Solution{public: int f(vector<int>& a){ stable_sort(a.begin(), a.end(), [](int x,int y){return x>y;}); return a[0]; }};'],
  ['cpp', 'list.sort()', 'class Solution{public: int f(vector<int>& a){ list<int> l(a.begin(), a.end()); l.sort(); return l.front(); }};'],
  ['java', 'Arrays.sort(a)', 'class Solution{ public int f(int[] a){ Arrays.sort(a); return a[0]; } }'],
  ['java', 'Arrays.sort(a, from, to)', 'class Solution{ public int f(int[] a){ Arrays.sort(a, 0, a.length); return a[0]; } }'],
  ['java', 'Collections.sort(list)', 'class Solution{ public int f(List<Integer> a){ Collections.sort(a); return a.get(0); } }'],
  ['java', 'list.sort(null)', 'class Solution{ public int f(List<Integer> a){ a.sort(null); return a.get(0); } }'],
  ['py', 'sorted(x)', 'def f(a):\n    b = sorted(a)\n    return b[0]'],
  ['py', 'sorted(x) inside a class', 'class Solution:\n    def f(self, a):\n        b = sorted(a)\n        return b[0]'],
  ['py', 'x.sort() inside a class', 'class Solution:\n    def f(self, a):\n        a.sort()\n        return a[0]'],
  ['py', 'x.sort()', 'def f(a):\n    a.sort()\n    return a[0]']
];

// the first C++ compile on a busy or cold machine can take minutes: pay that once, outside the checks
test.before(() => exec.probe({ lang: 'cpp', code: CASES[0][2], entry: 'f', runs: [{ n: 8, args: gen(8) }] }), { timeout: 300000 });

for (const [lang, name, code] of CASES) {
  test(`sort cost / ${lang} / ${name}`, { timeout: 120000 }, async () => {
    const r = await exec.probe({ lang, code, entry: 'f', runs: [64, 128, 256, 512, 1024].map(n => ({ n, args: gen(n) })) });
    const fit = C.fit(r.points.map(p => ({ n: p.n, y: p.ops })));
    assert.strictEqual(fit && fit.label, 'O(n log n)', r.points.map(p => p.ops).join(' '));
  });
}

test('sort cost / a loop without a sort is still linear', async () => {
  const r = await exec.probe({ lang: 'py', code: 'def f(a):\n    m = a[0]\n    for x in a:\n        m = min(m, x)\n    return m', entry: 'f', runs: [64, 128, 256, 512, 1024].map(n => ({ n, args: gen(n) })) });
  assert.strictEqual(C.fit(r.points.map(p => ({ n: p.n, y: p.ops }))).label, 'O(n)');
});
