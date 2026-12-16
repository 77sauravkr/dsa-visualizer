// Striver A2Z step 16 / SDE day 17-18 — dynamic programming: plain recursion (brute) vs DP (optimal)
module.exports = [
{ id: 'dp-climb-stairs', sheet: 'A2Z 16.1', title: 'Climbing stairs', entry: 'climbStairs',
  tests: [['1'], ['2'], ['5'], ['10']], expected: ['1', '2', '8', '89'],
  gen: 'n => [n]', sizes: [4, 8, 12, 16, 20, 22], complexity: { brute: 'O(2ⁿ)', optimal: 'O(n)' },
  brute: { js: `function climbStairs(n){ if(n<=2) return n; return climbStairs(n-1)+climbStairs(n-2); }`,
    cpp: `int climbStairs(int n){ if(n<=2) return n; return climbStairs(n-1)+climbStairs(n-2); }`,
    java: `int climbStairs(int n){ if(n<=2) return n; return climbStairs(n-1)+climbStairs(n-2); }` },
  optimal: { js: `function climbStairs(n){ if(n<=2) return n; let a=1,b=2; for(let i=3;i<=n;i++){ const c=a+b; a=b; b=c; } return b; }`,
    cpp: `int climbStairs(int n){ if(n<=2) return n; int a=1,b=2; for(int i=3;i<=n;i++){ int c=a+b; a=b; b=c; } return b; }`,
    java: `int climbStairs(int n){ if(n<=2) return n; int a=1,b=2; for(int i=3;i<=n;i++){ int c=a+b; a=b; b=c; } return b; }` } },

{ id: 'dp-house-robber', sheet: 'A2Z 16.2', title: 'House robber', entry: 'rob',
  tests: [['[1,2,3,1]'], ['[2,7,9,3,1]'], ['[5]'], ['[2,1,1,2]']], expected: ['4', '12', '5', '4'],
  gen: 'n => [Array.from({length: n}, (_, i) => (i * 7) % 11 + 1)]', sizes: [4, 8, 12, 16, 20], complexity: { brute: 'O(2ⁿ)', optimal: 'O(n)' },
  brute: { js: `function f(a,i){ if(i<0) return 0; return Math.max(a[i]+f(a,i-2),f(a,i-1)); }
function rob(a){ return f(a,a.length-1); }`,
    cpp: `int f(vector<int>& a,int i){ if(i<0) return 0; return max(a[i]+f(a,i-2),f(a,i-1)); }
int rob(vector<int>& a){ return f(a,(int)a.size()-1); }`,
    java: `int f(int[] a,int i){ if(i<0) return 0; return Math.max(a[i]+f(a,i-2),f(a,i-1)); }
int rob(int[] a){ return f(a,a.length-1); }` },
  optimal: { js: `function rob(a){ let prev=0,cur=0; for(let i=0;i<a.length;i++){ const t=Math.max(cur,prev+a[i]); prev=cur; cur=t; } return cur; }`,
    cpp: `int rob(vector<int>& a){ int prev=0,cur=0; for(int i=0;i<a.size();i++){ int t=max(cur,prev+a[i]); prev=cur; cur=t; } return cur; }`,
    java: `int rob(int[] a){ int prev=0,cur=0; for(int i=0;i<a.length;i++){ int t=Math.max(cur,prev+a[i]); prev=cur; cur=t; } return cur; }` } },

{ id: 'dp-frog-jump', sheet: 'A2Z 16.1', title: 'Frog jump (min energy)', entry: 'frogJump',
  tests: [['[10,20,30,10]'], ['[10,50,10]'], ['[30,10,60,10,60,50]'], ['[5]']], expected: ['20', '0', '40', '0'],
  gen: 'n => [Array.from({length: n}, (_, i) => (i * 37) % 23)]', sizes: [4, 8, 12, 16, 20], complexity: { brute: 'O(2ⁿ)', optimal: 'O(n)' },
  brute: { js: `function f(h,i){ if(i===0) return 0; let a=f(h,i-1)+Math.abs(h[i]-h[i-1]); if(i>1){ const b=f(h,i-2)+Math.abs(h[i]-h[i-2]); if(b<a) a=b; } return a; }
function frogJump(h){ return f(h,h.length-1); }`,
    cpp: `int f(vector<int>& h,int i){ if(i==0) return 0; int a=f(h,i-1)+abs(h[i]-h[i-1]); if(i>1){ int b=f(h,i-2)+abs(h[i]-h[i-2]); if(b<a) a=b; } return a; }
int frogJump(vector<int>& h){ return f(h,(int)h.size()-1); }`,
    java: `int f(int[] h,int i){ if(i==0) return 0; int a=f(h,i-1)+Math.abs(h[i]-h[i-1]); if(i>1){ int b=f(h,i-2)+Math.abs(h[i]-h[i-2]); if(b<a) a=b; } return a; }
int frogJump(int[] h){ return f(h,h.length-1); }` },
  optimal: { js: `function frogJump(h){ let p2=0,p1=0; for(let i=1;i<h.length;i++){ let a=p1+Math.abs(h[i]-h[i-1]); if(i>1){ const b=p2+Math.abs(h[i]-h[i-2]); if(b<a) a=b; } p2=p1; p1=a; } return p1; }`,
    cpp: `int frogJump(vector<int>& h){ int p2=0,p1=0; for(int i=1;i<h.size();i++){ int a=p1+abs(h[i]-h[i-1]); if(i>1){ int b=p2+abs(h[i]-h[i-2]); if(b<a) a=b; } p2=p1; p1=a; } return p1; }`,
    java: `int frogJump(int[] h){ int p2=0,p1=0; for(int i=1;i<h.length;i++){ int a=p1+Math.abs(h[i]-h[i-1]); if(i>1){ int b=p2+Math.abs(h[i]-h[i-2]); if(b<a) a=b; } p2=p1; p1=a; } return p1; }` } },

{ id: 'dp-min-path-sum', sheet: 'A2Z 16.3 / SDE D?', title: 'Minimum path sum in a grid', entry: 'minPathSum',
  tests: [['[[1,3,1],[1,5,1],[4,2,1]]'], ['[[1,2,3],[4,5,6]]'], ['[[5]]'], ['[[1,2],[1,1]]']], expected: ['7', '12', '5', '3'],
  brute: { js: `function f(g,i,j){ if(i===0&&j===0) return g[0][0]; if(i<0||j<0) return 1e9; return g[i][j]+Math.min(f(g,i-1,j),f(g,i,j-1)); }
function minPathSum(g){ return f(g,g.length-1,g[0].length-1); }`,
    cpp: `int f(vector<vector<int>>& g,int i,int j){ if(i==0&&j==0) return g[0][0]; if(i<0||j<0) return 1000000000; return g[i][j]+min(f(g,i-1,j),f(g,i,j-1)); }
int minPathSum(vector<vector<int>>& g){ return f(g,(int)g.size()-1,(int)g[0].size()-1); }`,
    java: `int f(int[][] g,int i,int j){ if(i==0&&j==0) return g[0][0]; if(i<0||j<0) return 1000000000; return g[i][j]+Math.min(f(g,i-1,j),f(g,i,j-1)); }
int minPathSum(int[][] g){ return f(g,g.length-1,g[0].length-1); }` },
  optimal: { js: `function minPathSum(g){ const R=g.length,C=g[0].length; const dp=g.map(r=>r.map(()=>0)); for(let i=0;i<R;i++){ for(let j=0;j<C;j++){ if(i===0&&j===0) dp[i][j]=g[i][j]; else { const up=i>0?dp[i-1][j]:1e9, left=j>0?dp[i][j-1]:1e9; dp[i][j]=g[i][j]+Math.min(up,left); } } } return dp[R-1][C-1]; }`,
    cpp: `int minPathSum(vector<vector<int>>& g){ int R=g.size(),C=g[0].size(); vector<vector<int>> dp(R,vector<int>(C,0)); for(int i=0;i<R;i++){ for(int j=0;j<C;j++){ if(i==0&&j==0) dp[i][j]=g[i][j]; else { int up=i>0?dp[i-1][j]:1000000000, left=j>0?dp[i][j-1]:1000000000; dp[i][j]=g[i][j]+min(up,left); } } } return dp[R-1][C-1]; }`,
    java: `int minPathSum(int[][] g){ int R=g.length,C=g[0].length; int[][] dp=new int[R][C]; for(int i=0;i<R;i++){ for(int j=0;j<C;j++){ if(i==0&&j==0) dp[i][j]=g[i][j]; else { int up=i>0?dp[i-1][j]:1000000000, left=j>0?dp[i][j-1]:1000000000; dp[i][j]=g[i][j]+Math.min(up,left); } } } return dp[R-1][C-1]; }` } },

{ id: 'dp-unique-paths', sheet: 'A2Z 16.3 / SDE D3', title: 'Unique paths in a grid', entry: 'uniquePaths',
  tests: [['3', '7'], ['3', '2'], ['1', '1'], ['7', '3']], expected: ['28', '3', '1', '28'],
  gen: 'n => [n, n]', sizes: [2, 3, 4, 5, 6, 7, 8], complexity: { brute: 'O(2ⁿ)' },
  brute: { js: `function f(i,j){ if(i===0&&j===0) return 1; if(i<0||j<0) return 0; return f(i-1,j)+f(i,j-1); }
function uniquePaths(m,n){ return f(m-1,n-1); }`,
    cpp: `int f(int i,int j){ if(i==0&&j==0) return 1; if(i<0||j<0) return 0; return f(i-1,j)+f(i,j-1); }
int uniquePaths(int m,int n){ return f(m-1,n-1); }`,
    java: `int f(int i,int j){ if(i==0&&j==0) return 1; if(i<0||j<0) return 0; return f(i-1,j)+f(i,j-1); }
int uniquePaths(int m,int n){ return f(m-1,n-1); }` },
  optimal: { js: `function uniquePaths(m,n){ const dp=new Array(n).fill(1); for(let i=1;i<m;i++){ for(let j=1;j<n;j++){ dp[j]+=dp[j-1]; } } return dp[n-1]; }`,
    cpp: `int uniquePaths(int m,int n){ vector<int> dp(n,1); for(int i=1;i<m;i++){ for(int j=1;j<n;j++){ dp[j]+=dp[j-1]; } } return dp[n-1]; }`,
    java: `int uniquePaths(int m,int n){ int[] dp=new int[n]; Arrays.fill(dp,1); for(int i=1;i<m;i++){ for(int j=1;j<n;j++){ dp[j]+=dp[j-1]; } } return dp[n-1]; }` } },

{ id: 'dp-lis', sheet: 'A2Z 16.5 / SDE D?', title: 'Longest increasing subsequence', entry: 'lengthOfLIS',
  tests: [['[10,9,2,5,3,7,101,18]'], ['[0,1,0,3,2,3]'], ['[7,7,7,7]'], ['[1]']], expected: ['4', '4', '1', '1'],
  gen: 'n => [Array.from({length: n}, (_, i) => (i * 7919) % 1009)]', sizes: [16, 32, 64, 128, 256, 512], complexity: { brute: 'O(n²)', optimal: 'O(n log n)' },
  brute: { js: `function lengthOfLIS(a){ const n=a.length, dp=new Array(n).fill(1); let best=1; for(let i=1;i<n;i++){ for(let j=0;j<i;j++){ if(a[j]<a[i]&&dp[j]+1>dp[i]) dp[i]=dp[j]+1; } if(dp[i]>best) best=dp[i]; } return best; }`,
    cpp: `int lengthOfLIS(vector<int>& a){ int n=a.size(); vector<int> dp(n,1); int best=1; for(int i=1;i<n;i++){ for(int j=0;j<i;j++){ if(a[j]<a[i]&&dp[j]+1>dp[i]) dp[i]=dp[j]+1; } if(dp[i]>best) best=dp[i]; } return best; }`,
    java: `int lengthOfLIS(int[] a){ int n=a.length; int[] dp=new int[n]; Arrays.fill(dp,1); int best=1; for(int i=1;i<n;i++){ for(int j=0;j<i;j++){ if(a[j]<a[i]&&dp[j]+1>dp[i]) dp[i]=dp[j]+1; } if(dp[i]>best) best=dp[i]; } return best; }` },
  optimal: { js: `function lengthOfLIS(a){ const t=[]; for(let i=0;i<a.length;i++){ let lo=0,hi=t.length; while(lo<hi){ const mid=(lo+hi)>>1; if(t[mid]<a[i]) lo=mid+1; else hi=mid; } t[lo]=a[i]; } return t.length; }`,
    cpp: `int lengthOfLIS(vector<int>& a){ vector<int> t; for(int i=0;i<a.size();i++){ int lo=0,hi=t.size(); while(lo<hi){ int mid=(lo+hi)/2; if(t[mid]<a[i]) lo=mid+1; else hi=mid; } if(lo==t.size()) t.push_back(a[i]); else t[lo]=a[i]; } return t.size(); }`,
    java: `int lengthOfLIS(int[] a){ List<Integer> t=new ArrayList<>(); for(int i=0;i<a.length;i++){ int lo=0,hi=t.size(); while(lo<hi){ int mid=(lo+hi)/2; if(t.get(mid)<a[i]) lo=mid+1; else hi=mid; } if(lo==t.size()) t.add(a[i]); else t.set(lo,a[i]); } return t.size(); }` } },

{ id: 'dp-edit-distance', sheet: 'A2Z 16.7 / SDE D?', title: 'Edit distance', entry: 'minDistance',
  tests: [['"horse"', '"ros"'], ['"abc"', '"yabd"'], ['""', '"a"'], ['"abc"', '"abc"'], ['"ab"', '"ba"']], expected: ['3', '2', '1', '0', '2'],
  brute: { js: `function f(a,b,i,j){ if(i===0) return j; if(j===0) return i; if(a[i-1]===b[j-1]) return f(a,b,i-1,j-1); return 1+Math.min(f(a,b,i-1,j),f(a,b,i,j-1),f(a,b,i-1,j-1)); }
function minDistance(a,b){ return f(a,b,a.length,b.length); }`,
    cpp: `int f(string& a,string& b,int i,int j){ if(i==0) return j; if(j==0) return i; if(a[i-1]==b[j-1]) return f(a,b,i-1,j-1); return 1+min(f(a,b,i-1,j),min(f(a,b,i,j-1),f(a,b,i-1,j-1))); }
int minDistance(string a,string b){ return f(a,b,a.size(),b.size()); }`,
    java: `int f(String a,String b,int i,int j){ if(i==0) return j; if(j==0) return i; if(a.charAt(i-1)==b.charAt(j-1)) return f(a,b,i-1,j-1); return 1+Math.min(f(a,b,i-1,j),Math.min(f(a,b,i,j-1),f(a,b,i-1,j-1))); }
int minDistance(String a,String b){ return f(a,b,a.length(),b.length()); }` },
  optimal: { js: `function minDistance(a,b){ const m=a.length,n=b.length; const dp=Array.from({length:m+1},()=>new Array(n+1).fill(0)); for(let i=0;i<=m;i++) dp[i][0]=i; for(let j=0;j<=n;j++) dp[0][j]=j; for(let i=1;i<=m;i++){ for(let j=1;j<=n;j++){ if(a[i-1]===b[j-1]) dp[i][j]=dp[i-1][j-1]; else dp[i][j]=1+Math.min(dp[i-1][j],dp[i][j-1],dp[i-1][j-1]); } } return dp[m][n]; }`,
    cpp: `int minDistance(string a,string b){ int m=a.size(),n=b.size(); vector<vector<int>> dp(m+1,vector<int>(n+1,0)); for(int i=0;i<=m;i++) dp[i][0]=i; for(int j=0;j<=n;j++) dp[0][j]=j; for(int i=1;i<=m;i++){ for(int j=1;j<=n;j++){ if(a[i-1]==b[j-1]) dp[i][j]=dp[i-1][j-1]; else dp[i][j]=1+min(dp[i-1][j],min(dp[i][j-1],dp[i-1][j-1])); } } return dp[m][n]; }`,
    java: `int minDistance(String a,String b){ int m=a.length(),n=b.length(); int[][] dp=new int[m+1][n+1]; for(int i=0;i<=m;i++) dp[i][0]=i; for(int j=0;j<=n;j++) dp[0][j]=j; for(int i=1;i<=m;i++){ for(int j=1;j<=n;j++){ if(a.charAt(i-1)==b.charAt(j-1)) dp[i][j]=dp[i-1][j-1]; else dp[i][j]=1+Math.min(dp[i-1][j],Math.min(dp[i][j-1],dp[i-1][j-1])); } } return dp[m][n]; }` } },

{ id: 'dp-knapsack', sheet: 'A2Z 16.4', title: '0/1 knapsack', entry: 'knapsack',
  tests: [['[1,2,3]', '[6,10,12]', '5'], ['[1,2,3]', '[6,10,12]', '0'], ['[4,5,1]', '[1,2,3]', '4'], ['[1,3,4,5]', '[1,4,5,7]', '7']], expected: ['22', '0', '3', '9'],
  brute: { js: `function f(w,v,i,c){ if(i<0||c===0) return 0; let skip=f(w,v,i-1,c); if(w[i]<=c){ const take=v[i]+f(w,v,i-1,c-w[i]); if(take>skip) skip=take; } return skip; }
function knapsack(w,v,cap){ return f(w,v,w.length-1,cap); }`,
    cpp: `int f(vector<int>& w,vector<int>& v,int i,int c){ if(i<0||c==0) return 0; int skip=f(w,v,i-1,c); if(w[i]<=c){ int take=v[i]+f(w,v,i-1,c-w[i]); if(take>skip) skip=take; } return skip; }
int knapsack(vector<int>& w,vector<int>& v,int cap){ return f(w,v,(int)w.size()-1,cap); }`,
    java: `int f(int[] w,int[] v,int i,int c){ if(i<0||c==0) return 0; int skip=f(w,v,i-1,c); if(w[i]<=c){ int take=v[i]+f(w,v,i-1,c-w[i]); if(take>skip) skip=take; } return skip; }
int knapsack(int[] w,int[] v,int cap){ return f(w,v,w.length-1,cap); }` },
  optimal: { js: `function knapsack(w,v,cap){ const n=w.length; const dp=Array.from({length:n+1},()=>new Array(cap+1).fill(0)); for(let i=1;i<=n;i++){ for(let c=0;c<=cap;c++){ dp[i][c]=dp[i-1][c]; if(w[i-1]<=c&&v[i-1]+dp[i-1][c-w[i-1]]>dp[i][c]) dp[i][c]=v[i-1]+dp[i-1][c-w[i-1]]; } } return dp[n][cap]; }`,
    cpp: `int knapsack(vector<int>& w,vector<int>& v,int cap){ int n=w.size(); vector<vector<int>> dp(n+1,vector<int>(cap+1,0)); for(int i=1;i<=n;i++){ for(int c=0;c<=cap;c++){ dp[i][c]=dp[i-1][c]; if(w[i-1]<=c&&v[i-1]+dp[i-1][c-w[i-1]]>dp[i][c]) dp[i][c]=v[i-1]+dp[i-1][c-w[i-1]]; } } return dp[n][cap]; }`,
    java: `int knapsack(int[] w,int[] v,int cap){ int n=w.length; int[][] dp=new int[n+1][cap+1]; for(int i=1;i<=n;i++){ for(int c=0;c<=cap;c++){ dp[i][c]=dp[i-1][c]; if(w[i-1]<=c&&v[i-1]+dp[i-1][c-w[i-1]]>dp[i][c]) dp[i][c]=v[i-1]+dp[i-1][c-w[i-1]]; } } return dp[n][cap]; }` } },

{ id: 'dp-coin-change', sheet: 'A2Z 16.6 / SDE D?', title: 'Coin change (fewest coins)', entry: 'coinChange',
  tests: [['[1,2,5]', '11'], ['[2]', '3'], ['[1]', '0'], ['[1,2,5]', '7']], expected: ['3', '-1', '0', '2'],
  brute: { js: `function f(c,a){ if(a===0) return 0; if(a<0) return 1e9; let best=1e9; for(const x of c){ const r=f(c,a-x)+1; if(r<best) best=r; } return best; }
function coinChange(c,a){ const r=f(c,a); return r>=1e9?-1:r; }`,
    cpp: `int f(vector<int>& c,int a){ if(a==0) return 0; if(a<0) return 1000000000; int best=1000000000; for(int x: c){ int r=f(c,a-x)+1; if(r<best) best=r; } return best; }
int coinChange(vector<int>& c,int a){ int r=f(c,a); return r>=1000000000?-1:r; }`,
    java: `int f(int[] c,int a){ if(a==0) return 0; if(a<0) return 1000000000; int best=1000000000; for(int x: c){ int r=f(c,a-x)+1; if(r<best) best=r; } return best; }
int coinChange(int[] c,int a){ int r=f(c,a); return r>=1000000000?-1:r; }` },
  optimal: { js: `function coinChange(c,a){ const dp=new Array(a+1).fill(1e9); dp[0]=0; for(let i=1;i<=a;i++){ for(const x of c){ if(x<=i&&dp[i-x]+1<dp[i]) dp[i]=dp[i-x]+1; } } return dp[a]>=1e9?-1:dp[a]; }`,
    cpp: `int coinChange(vector<int>& c,int a){ vector<int> dp(a+1,1000000000); dp[0]=0; for(int i=1;i<=a;i++){ for(int x: c){ if(x<=i&&dp[i-x]+1<dp[i]) dp[i]=dp[i-x]+1; } } return dp[a]>=1000000000?-1:dp[a]; }`,
    java: `int coinChange(int[] c,int a){ int[] dp=new int[a+1]; Arrays.fill(dp,1000000000); dp[0]=0; for(int i=1;i<=a;i++){ for(int x: c){ if(x<=i&&dp[i-x]+1<dp[i]) dp[i]=dp[i-x]+1; } } return dp[a]>=1000000000?-1:dp[a]; }` } },

{ id: 'dp-subset-sum', sheet: 'A2Z 16.4', title: 'Subset sum equals target', entry: 'subsetSum',
  tests: [['[3,34,4,12,5,2]', '9'], ['[3,34,4,12,5,2]', '30'], ['[1]', '1'], ['[]', '0']], expected: ['true', 'false', 'true', 'true'],
  brute: { js: `function f(a,i,t){ if(t===0) return true; if(i<0) return false; return f(a,i-1,t)||(a[i]<=t&&f(a,i-1,t-a[i])); }
function subsetSum(a,t){ return f(a,a.length-1,t); }`,
    cpp: `bool f(vector<int>& a,int i,int t){ if(t==0) return true; if(i<0) return false; return f(a,i-1,t)||(a[i]<=t&&f(a,i-1,t-a[i])); }
bool subsetSum(vector<int>& a,int t){ return f(a,(int)a.size()-1,t); }`,
    java: `boolean f(int[] a,int i,int t){ if(t==0) return true; if(i<0) return false; return f(a,i-1,t)||(a[i]<=t&&f(a,i-1,t-a[i])); }
boolean subsetSum(int[] a,int t){ return f(a,a.length-1,t); }` },
  optimal: { js: `function subsetSum(a,t){ const dp=new Array(t+1).fill(false); dp[0]=true; for(let i=0;i<a.length;i++){ for(let s=t;s>=a[i];s--){ if(dp[s-a[i]]) dp[s]=true; } } return dp[t]; }`,
    cpp: `bool subsetSum(vector<int>& a,int t){ vector<int> dp(t+1,0); dp[0]=1; for(int i=0;i<a.size();i++){ for(int s=t;s>=a[i];s--){ if(dp[s-a[i]]) dp[s]=1; } } return dp[t]==1; }`,
    java: `boolean subsetSum(int[] a,int t){ boolean[] dp=new boolean[t+1]; dp[0]=true; for(int i=0;i<a.length;i++){ for(int s=t;s>=a[i];s--){ if(dp[s-a[i]]) dp[s]=true; } } return dp[t]; }` } },

{ id: 'dp-partition-equal-subset', sheet: 'A2Z 16.4', title: 'Partition equal subset sum', entry: 'canPartition',
  tests: [['[1,5,11,5]'], ['[1,2,3,5]'], ['[2,2]'], ['[1]']], expected: ['true', 'false', 'true', 'false'],
  brute: { js: `function f(a,i,t){ if(t===0) return true; if(i<0||t<0) return false; return f(a,i-1,t-a[i])||f(a,i-1,t); }
function canPartition(a){ let s=0; for(const x of a) s+=x; if(s%2!==0) return false; return f(a,a.length-1,s/2); }`,
    cpp: `bool f(vector<int>& a,int i,int t){ if(t==0) return true; if(i<0||t<0) return false; return f(a,i-1,t-a[i])||f(a,i-1,t); }
bool canPartition(vector<int>& a){ int s=0; for(int x: a) s+=x; if(s%2!=0) return false; return f(a,(int)a.size()-1,s/2); }`,
    java: `boolean f(int[] a,int i,int t){ if(t==0) return true; if(i<0||t<0) return false; return f(a,i-1,t-a[i])||f(a,i-1,t); }
boolean canPartition(int[] a){ int s=0; for(int x: a) s+=x; if(s%2!=0) return false; return f(a,a.length-1,s/2); }` },
  optimal: { js: `function canPartition(a){ let s=0; for(const x of a) s+=x; if(s%2!==0) return false; const t=s/2; const dp=new Array(t+1).fill(false); dp[0]=true; for(let i=0;i<a.length;i++){ for(let j=t;j>=a[i];j--){ if(dp[j-a[i]]) dp[j]=true; } } return dp[t]; }`,
    cpp: `bool canPartition(vector<int>& a){ int s=0; for(int x: a) s+=x; if(s%2!=0) return false; int t=s/2; vector<int> dp(t+1,0); dp[0]=1; for(int i=0;i<a.size();i++){ for(int j=t;j>=a[i];j--){ if(dp[j-a[i]]) dp[j]=1; } } return dp[t]==1; }`,
    java: `boolean canPartition(int[] a){ int s=0; for(int x: a) s+=x; if(s%2!=0) return false; int t=s/2; boolean[] dp=new boolean[t+1]; dp[0]=true; for(int i=0;i<a.length;i++){ for(int j=t;j>=a[i];j--){ if(dp[j-a[i]]) dp[j]=true; } } return dp[t]; }` } },

{ id: 'dp-max-product-subarray', sheet: 'A2Z 16.5 / SDE D?', title: 'Maximum product subarray', entry: 'maxProduct',
  tests: [['[2,3,-2,4]'], ['[-2,0,-1]'], ['[-2]'], ['[-2,3,-4]']], expected: ['6', '0', '-2', '24'],
  gen: 'n => [Array.from({length: n}, (_, i) => (i % 3) + 1)]', sizes: [8, 16, 32, 64, 128, 256, 512], complexity: { brute: 'O(n²)', optimal: 'O(n)' },
  brute: { js: `function maxProduct(a){ let best=-Infinity; for(let i=0;i<a.length;i++){ let p=1; for(let j=i;j<a.length;j++){ p*=a[j]; if(p>best) best=p; } } return best; }`,
    cpp: `int maxProduct(vector<int>& a){ long long best=LLONG_MIN; for(int i=0;i<a.size();i++){ long long p=1; for(int j=i;j<a.size();j++){ p*=a[j]; if(p>best) best=p; } } return (int)best; }`,
    java: `int maxProduct(int[] a){ long best=Long.MIN_VALUE; for(int i=0;i<a.length;i++){ long p=1; for(int j=i;j<a.length;j++){ p*=a[j]; if(p>best) best=p; } } return (int)best; }` },
  optimal: { js: `function maxProduct(a){ let mx=a[0],mn=a[0],best=a[0]; for(let i=1;i<a.length;i++){ const x=a[i]; const t=Math.max(x,mx*x,mn*x); mn=Math.min(x,mx*x,mn*x); mx=t; if(mx>best) best=mx; } return best; }`,
    cpp: `int maxProduct(vector<int>& a){ int mx=a[0],mn=a[0],best=a[0]; for(int i=1;i<a.size();i++){ int x=a[i]; int t=max(x,max(mx*x,mn*x)); mn=min(x,min(mx*x,mn*x)); mx=t; if(mx>best) best=mx; } return best; }`,
    java: `int maxProduct(int[] a){ int mx=a[0],mn=a[0],best=a[0]; for(int i=1;i<a.length;i++){ int x=a[i]; int t=Math.max(x,Math.max(mx*x,mn*x)); mn=Math.min(x,Math.min(mx*x,mn*x)); mx=t; if(mx>best) best=mx; } return best; }` } },

{ id: 'dp-longest-palindromic-subsequence', sheet: 'A2Z 16.7', title: 'Longest palindromic subsequence', entry: 'longestPalindromeSubseq',
  tests: [['"bbbab"'], ['"cbbd"'], ['"a"'], ['"abcde"']], expected: ['4', '2', '1', '1'],
  brute: { js: `function f(s,i,j){ if(i>j) return 0; if(i===j) return 1; if(s[i]===s[j]) return 2+f(s,i+1,j-1); return Math.max(f(s,i+1,j),f(s,i,j-1)); }
function longestPalindromeSubseq(s){ return f(s,0,s.length-1); }`,
    cpp: `int f(string& s,int i,int j){ if(i>j) return 0; if(i==j) return 1; if(s[i]==s[j]) return 2+f(s,i+1,j-1); return max(f(s,i+1,j),f(s,i,j-1)); }
int longestPalindromeSubseq(string s){ return f(s,0,(int)s.size()-1); }`,
    java: `int f(String s,int i,int j){ if(i>j) return 0; if(i==j) return 1; if(s.charAt(i)==s.charAt(j)) return 2+f(s,i+1,j-1); return Math.max(f(s,i+1,j),f(s,i,j-1)); }
int longestPalindromeSubseq(String s){ return f(s,0,s.length()-1); }` },
  optimal: { js: `function longestPalindromeSubseq(s){ const n=s.length; const dp=Array.from({length:n},()=>new Array(n).fill(0)); for(let i=n-1;i>=0;i--){ dp[i][i]=1; for(let j=i+1;j<n;j++){ if(s[i]===s[j]) dp[i][j]=2+dp[i+1][j-1]; else dp[i][j]=Math.max(dp[i+1][j],dp[i][j-1]); } } return dp[0][n-1]; }`,
    cpp: `int longestPalindromeSubseq(string s){ int n=s.size(); vector<vector<int>> dp(n+1,vector<int>(n+1,0)); for(int i=n-1;i>=0;i--){ dp[i][i]=1; for(int j=i+1;j<n;j++){ if(s[i]==s[j]) dp[i][j]=2+dp[i+1][j-1]; else dp[i][j]=max(dp[i+1][j],dp[i][j-1]); } } return dp[0][n-1]; }`,
    java: `int longestPalindromeSubseq(String s){ int n=s.length(); int[][] dp=new int[n+1][n+1]; for(int i=n-1;i>=0;i--){ dp[i][i]=1; for(int j=i+1;j<n;j++){ if(s.charAt(i)==s.charAt(j)) dp[i][j]=2+dp[i+1][j-1]; else dp[i][j]=Math.max(dp[i+1][j],dp[i][j-1]); } } return dp[0][n-1]; }` } },

{ id: 'dp-word-break', sheet: 'A2Z 16.9 / SDE D?', title: 'Word break', entry: 'wordBreak',
  tests: [['"leetcode"', '["leet","code"]'], ['"applepenapple"', '["apple","pen"]'], ['"catsandog"', '["cats","dog","sand","and","cat"]'], ['"a"', '["b"]']], expected: ['true', 'true', 'false', 'false'],
  brute: { js: `function f(s,d,start){ if(start===s.length) return true; for(let e=start+1;e<=s.length;e++){ if(d.includes(s.substring(start,e))&&f(s,d,e)) return true; } return false; }
function wordBreak(s,d){ return f(s,d,0); }`,
    cpp: `bool f(string& s,vector<string>& d,int start){ if(start==s.size()) return true; for(int e=start+1;e<=s.size();e++){ string w=s.substr(start,e-start); if(find(d.begin(),d.end(),w)!=d.end()&&f(s,d,e)) return true; } return false; }
bool wordBreak(string s,vector<string>& d){ return f(s,d,0); }`,
    java: `boolean f(String s,List<String> d,int start){ if(start==s.length()) return true; for(int e=start+1;e<=s.length();e++){ if(d.contains(s.substring(start,e))&&f(s,d,e)) return true; } return false; }
boolean wordBreak(String s,List<String> d){ return f(s,d,0); }` },
  optimal: { js: `function wordBreak(s,d){ const set=new Set(d); const dp=new Array(s.length+1).fill(false); dp[0]=true; for(let i=1;i<=s.length;i++){ for(let j=0;j<i;j++){ if(dp[j]&&set.has(s.substring(j,i))){ dp[i]=true; break; } } } return dp[s.length]; }`,
    cpp: `bool wordBreak(string s,vector<string>& d){ set<string> st(d.begin(),d.end()); vector<int> dp(s.size()+1,0); dp[0]=1; for(int i=1;i<=s.size();i++){ for(int j=0;j<i;j++){ if(dp[j]&&st.count(s.substr(j,i-j))){ dp[i]=1; break; } } } return dp[s.size()]==1; }`,
    java: `boolean wordBreak(String s,List<String> d){ Set<String> set=new HashSet<>(d); boolean[] dp=new boolean[s.length()+1]; dp[0]=true; for(int i=1;i<=s.length();i++){ for(int j=0;j<i;j++){ if(dp[j]&&set.contains(s.substring(j,i))){ dp[i]=true; break; } } } return dp[s.length()]; }` } },

{ id: 'dp-decode-ways', sheet: 'A2Z 16.9', title: 'Decode ways', entry: 'numDecodings',
  tests: [['"12"'], ['"226"'], ['"06"'], ['"11106"'], ['"10"']], expected: ['2', '3', '0', '2', '1'],
  brute: { js: `function f(s,i){ if(i===s.length) return 1; if(s[i]==='0') return 0; let c=f(s,i+1); if(i+1<s.length&&(s[i]==='1'||(s[i]==='2'&&s[i+1]<='6'))) c+=f(s,i+2); return c; }
function numDecodings(s){ return f(s,0); }`,
    cpp: `int f(string& s,int i){ if(i==s.size()) return 1; if(s[i]=='0') return 0; int c=f(s,i+1); if(i+1<s.size()&&(s[i]=='1'||(s[i]=='2'&&s[i+1]<='6'))) c+=f(s,i+2); return c; }
int numDecodings(string s){ return f(s,0); }`,
    java: `int f(String s,int i){ if(i==s.length()) return 1; if(s.charAt(i)=='0') return 0; int c=f(s,i+1); if(i+1<s.length()&&(s.charAt(i)=='1'||(s.charAt(i)=='2'&&s.charAt(i+1)<='6'))) c+=f(s,i+2); return c; }
int numDecodings(String s){ return f(s,0); }` },
  optimal: { js: `function numDecodings(s){ const n=s.length; const dp=new Array(n+1).fill(0); dp[n]=1; for(let i=n-1;i>=0;i--){ if(s[i]==='0') dp[i]=0; else { dp[i]=dp[i+1]; if(i+1<n&&(s[i]==='1'||(s[i]==='2'&&s[i+1]<='6'))) dp[i]+=dp[i+2]; } } return dp[0]; }`,
    cpp: `int numDecodings(string s){ int n=s.size(); vector<int> dp(n+2,0); dp[n]=1; for(int i=n-1;i>=0;i--){ if(s[i]=='0') dp[i]=0; else { dp[i]=dp[i+1]; if(i+1<n&&(s[i]=='1'||(s[i]=='2'&&s[i+1]<='6'))) dp[i]+=dp[i+2]; } } return dp[0]; }`,
    java: `int numDecodings(String s){ int n=s.length(); int[] dp=new int[n+2]; dp[n]=1; for(int i=n-1;i>=0;i--){ if(s.charAt(i)=='0') dp[i]=0; else { dp[i]=dp[i+1]; if(i+1<n&&(s.charAt(i)=='1'||(s.charAt(i)=='2'&&s.charAt(i+1)<='6'))) dp[i]+=dp[i+2]; } } return dp[0]; }` } },
];
