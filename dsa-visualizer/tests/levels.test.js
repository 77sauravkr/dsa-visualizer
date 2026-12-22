// Every quest level: the reference solution passes all tests and beats the step budget; game scoring rules.
const test = require('node:test');
const assert = require('node:assert');
const { exec, deser } = require('./harness.js');
const { WORLDS, ALL, starter } = require('../js/levels.js');
const G = require('../js/game.js');

const PY = {
  sumAll: 't=0\nfor x in nums: t+=x\nreturn t',
  findMax: 'b=nums[0]\nfor x in nums:\n    if x>b: b=x\nreturn b',
  twoSum: 'seen={}\nfor i,x in enumerate(nums):\n    if target-x in seen: return [seen[target-x], i]\n    seen[x]=i\nreturn []',
  maxSubArray: 'best=cur=nums[0]\nfor x in nums[1:]:\n    cur=max(x,cur+x)\n    best=max(best,cur)\nreturn best',
  reverse: 'out=[]\nfor c in s:\n    out.append(c)\nreturn "".join(out[::-1])',
  isPalindrome: 'i,j=0,len(s)-1\nwhile i<j:\n    if s[i]!=s[j]: return False\n    i+=1\n    j-=1\nreturn True',
  firstUnique: 'c={}\nfor ch in s: c[ch]=c.get(ch,0)+1\nfor i,ch in enumerate(s):\n    if c[ch]==1: return i\nreturn -1',
  longestUnique: 'last={}\nleft=best=0\nfor i,ch in enumerate(s):\n    if ch in last and last[ch]>=left: left=last[ch]+1\n    last[ch]=i\n    best=max(best,i-left+1)\nreturn best',
  search: 'l,r=0,len(nums)-1\nwhile l<=r:\n    m=(l+r)//2\n    if nums[m]==target: return m\n    if nums[m]<target: l=m+1\n    else: r=m-1\nreturn -1',
  searchInsert: 'l,r=0,len(nums)\nwhile l<r:\n    m=(l+r)//2\n    if nums[m]<target: l=m+1\n    else: r=m\nreturn l',
  countOf: 'def first(t):\n    l,r=0,len(nums)\n    while l<r:\n        m=(l+r)//2\n        if nums[m]<t: l=m+1\n        else: r=m\n    return l\nreturn first(target+1)-first(target)',
  findMin: 'l,r=0,len(nums)-1\nwhile l<r:\n    m=(l+r)//2\n    if nums[m]>nums[r]: l=m+1\n    else: r=m\nreturn nums[l]',
  isValid: 'st=[]\npair={")":"(","]":"[","}":"{"}\nfor c in s:\n    if c in pair:\n        if not st or st.pop()!=pair[c]: return False\n    else: st.append(c)\nreturn not st',
  nextGreater: 'res=[-1]*len(nums)\nst=[]\nfor i,x in enumerate(nums):\n    while st and nums[st[-1]]<x:\n        res[st.pop()]=x\n    st.append(i)\nreturn res',
  dailyTemperatures: 'res=[0]*len(nums)\nst=[]\nfor i,x in enumerate(nums):\n    while st and nums[st[-1]]<x:\n        j=st.pop()\n        res[j]=i-j\n    st.append(i)\nreturn res',
  largestRectangle: 'st=[]\nbest=0\nfor i,h in enumerate(nums+[0]):\n    while st and nums[st[-1]]>=h:\n        top=nums[st.pop()]\n        width=i if not st else i-st[-1]-1\n        best=max(best,top*width)\n    st.append(i)\nreturn best',
  climbStairs: 'a,b=1,1\nfor _ in range(n):\n    a,b=b,a+b\nreturn a',
  rob: 'a=b=0\nfor x in nums:\n    a,b=b,max(b,a+x)\nreturn b',
  coinChange: 'INF=10**9\nbest=[0]+[INF]*amount\nfor a in range(1,amount+1):\n    for c in coins:\n        if c<=a and best[a-c]+1<best[a]: best[a]=best[a-c]+1\nreturn -1 if best[amount]==INF else best[amount]',
  lengthOfLIS: 't=[]\nfor x in nums:\n    l,r=0,len(t)\n    while l<r:\n        m=(l+r)//2\n        if t[m]<x: l=m+1\n        else: r=m\n    if l==len(t): t.append(x)\n    else: t[l]=x\nreturn len(t)'
};
const solution = l => starter(l, 'py').split('\n').slice(0, 2).join('\n') + '\n' + PY[l.fn].split('\n').map(x => '        ' + x).join('\n') + '\n';

test('every level: reference solution is right and within budget', async () => {
  assert.strictEqual(ALL.length, 20);
  assert.strictEqual(new Set(ALL.map(l => l.id)).size, ALL.length);
  for (const l of ALL) {
    for (const [args, want] of l.tests) {
      const r = await exec.run({ lang: 'py', code: solution(l), entry: l.fn, args, mode: 'count' });
      assert.ok(!r.error, l.id + ' ' + JSON.stringify(r.error));
      assert.deepStrictEqual(deser(r.result), want, l.id + ' ' + JSON.stringify(args));
    }
    const big = await exec.run({ lang: 'py', code: solution(l), entry: l.fn, args: l.big(), mode: 'count' });
    assert.ok(!big.error && big.stats.steps <= l.budget * 0.8, `${l.id}: ${big.stats.steps} steps, budget ${l.budget}`);
  }
});

test('starter code compiles in C++ and Java', async () => {
  for (const lang of ['cpp', 'java']) for (const l of [ALL[0], ALL[2], ALL[5], ALL[16]]) {
    const r = await exec.run({ lang, code: starter(l, lang), entry: l.fn, args: l.tests[0][0], mode: 'count' });
    assert.ok(!r.error, lang + ' ' + l.id);
  }
});

test('brute force misses the two-sum budget', async () => {
  const l = ALL.find(x => x.id === 'twosum');
  const code = 'class Solution:\n    def twoSum(self, nums, target):\n        for i in range(len(nums)):\n            for j in range(i+1,len(nums)):\n                if nums[i]+nums[j]==target:\n                    return [i,j]\n';
  const r = await exec.run({ lang: 'py', code, entry: l.fn, args: l.big(), mode: 'count' });
  assert.ok(r.stats.steps > l.budget);
});

test('scoring: stars pay once, streak counts days, levels unlock in order', () => {
  const s = G.fresh(), [a, b] = WORLDS[0].levels;
  assert.ok(G.unlocked(s, WORLDS, a) && !G.unlocked(s, WORLDS, b));
  let r = G.solve(s, WORLDS, a, false, '2026-12-22');
  assert.deepStrictEqual([r.xp, r.daily, G.stars(r.stars), r.badges], [40, 30, 2, ['first']]);
  assert.ok(G.unlocked(s, WORLDS, b));
  r = G.solve(s, WORLDS, a, false, '2026-12-22');
  assert.deepStrictEqual([r.xp, r.daily], [0, 0]);
  r = G.solve(s, WORLDS, a, true, '2026-12-23');
  assert.deepStrictEqual([r.xp, s.streak], [20, 2]);
  assert.strictEqual(G.streakNow(s, '2026-12-26'), 0);
  G.solve(s, WORLDS, b, true, '2027-01-05');
  assert.strictEqual(s.streak, 1);
  assert.deepStrictEqual([G.rank(0).n, G.rank(99).n, G.rank(100).n, G.rank(300).n], [1, 1, 2, 3]);
});
