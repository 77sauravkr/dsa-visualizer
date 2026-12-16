// Run at image build time: proves clang++ and javac work, and builds the precompiled header so the first user is not slow.
const exec = require('./lib/exec.js');
(async () => {
  const cpp = await exec.run({ lang: 'cpp', code: 'class Solution{public: vector<int> f(vector<int>& a){ for(auto& x:a) x*=2; return a; }};', entry: 'f', args: [[1, 2, 3]], mode: 'trace' });
  const java = await exec.run({ lang: 'java', code: 'class Solution{ public int f(int[] a){ int s=0; for(int x:a) s+=x; return s; } }', entry: 'f', args: [[1, 2, 3]], mode: 'trace' });
  const ok = cpp.result && cpp.result.v && cpp.result.v.join() === '2,4,6' && java.result === 6;
  console.log('warmup', ok ? 'ok' : 'FAILED', JSON.stringify(cpp.error || null), JSON.stringify(java.error || null));
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error('warmup failed:', e.message); process.exit(1); });
