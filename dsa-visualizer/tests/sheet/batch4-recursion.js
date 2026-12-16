// Striver A2Z step 7 / SDE day 8 & 12 — recursion and backtracking
module.exports = [
{ id: 'rec-subsets', sheet: 'A2Z 7.2 / SDE D8', title: 'Subsets: bitmask vs recursion', entry: 'subsets', cmp: 'sortedDeep',
  tests: [['[1,2,3]'], ['[0]'], ['[]'], ['[5,7]']], expected: ['[[],[1],[2],[1,2],[3],[1,3],[2,3],[1,2,3]]', '[[],[0]]', '[[]]', '[[],[5],[7],[5,7]]'],
  gen: 'n => [Array.from({length: n}, (_, i) => i)]', sizes: [4, 6, 8, 10, 12, 14], complexity: { brute: 'O(2ⁿ)', optimal: 'O(2ⁿ)' },
  brute: { js: `function subsets(a){ const n=a.length, r=[]; for(let m=0;m<(1<<n);m++){ const s=[]; for(let i=0;i<n;i++){ if(m&(1<<i)) s.push(a[i]); } r.push(s); } return r; }`,
    cpp: `vector<vector<int>> subsets(vector<int>& a){ int n=a.size(); vector<vector<int>> r; for(int m=0;m<(1<<n);m++){ vector<int> s; for(int i=0;i<n;i++){ if(m&(1<<i)) s.push_back(a[i]); } r.push_back(s); } return r; }`,
    java: `List<List<Integer>> subsets(int[] a){ int n=a.length; List<List<Integer>> r=new ArrayList<>(); for(int m=0;m<(1<<n);m++){ List<Integer> s=new ArrayList<>(); for(int i=0;i<n;i++){ if((m&(1<<i))!=0) s.add(a[i]); } r.add(s); } return r; }` },
  optimal: { js: `function go(a,i,cur,out){ if(i===a.length){ out.push(cur.slice()); return; } go(a,i+1,cur,out); cur.push(a[i]); go(a,i+1,cur,out); cur.pop(); }
function subsets(a){ const out=[]; go(a,0,[],out); return out; }`,
    cpp: `void go(vector<int>& a,int i,vector<int>& cur,vector<vector<int>>& out){ if(i==a.size()){ out.push_back(cur); return; } go(a,i+1,cur,out); cur.push_back(a[i]); go(a,i+1,cur,out); cur.pop_back(); }
vector<vector<int>> subsets(vector<int>& a){ vector<vector<int>> out; vector<int> cur; go(a,0,cur,out); return out; }`,
    java: `void go(int[] a,int i,List<Integer> cur,List<List<Integer>> out){ if(i==a.length){ out.add(new ArrayList<>(cur)); return; } go(a,i+1,cur,out); cur.add(a[i]); go(a,i+1,cur,out); cur.remove(cur.size()-1); }
List<List<Integer>> subsets(int[] a){ List<List<Integer>> out=new ArrayList<>(); go(a,0,new ArrayList<>(),out); return out; }` } },

{ id: 'rec-subsets-dup', sheet: 'A2Z 7.2 / SDE D8', title: 'Subsets II (with duplicates)', entry: 'subsetsDup', cmp: 'sortedDeep',
  tests: [['[1,2,2]'], ['[0]'], ['[4,4,4,1,4]']], expected: ['[[],[1],[1,2],[1,2,2],[2],[2,2]]', '[[],[0]]', '[[],[1],[1,4],[1,4,4],[1,4,4,4],[1,4,4,4,4],[4],[4,4],[4,4,4],[4,4,4,4]]'],
  brute: { js: `function subsetsDup(a){ a=[...a].sort((x,y)=>x-y); const seen=new Set(), r=[]; const n=a.length; for(let m=0;m<(1<<n);m++){ const s=[]; for(let i=0;i<n;i++){ if(m&(1<<i)) s.push(a[i]); } const k=s.join(','); if(!seen.has(k)){ seen.add(k); r.push(s); } } return r; }`,
    cpp: `vector<vector<int>> subsetsDup(vector<int>& in){ vector<int> a=in; sort(a.begin(),a.end()); set<vector<int>> st; int n=a.size(); for(int m=0;m<(1<<n);m++){ vector<int> s; for(int i=0;i<n;i++){ if(m&(1<<i)) s.push_back(a[i]); } st.insert(s); } return vector<vector<int>>(st.begin(),st.end()); }`,
    java: `List<List<Integer>> subsetsDup(int[] in){ int[] a=in.clone(); Arrays.sort(a); Set<List<Integer>> st=new LinkedHashSet<>(); int n=a.length; for(int m=0;m<(1<<n);m++){ List<Integer> s=new ArrayList<>(); for(int i=0;i<n;i++){ if((m&(1<<i))!=0) s.add(a[i]); } st.add(s); } return new ArrayList<>(st); }` },
  optimal: { js: `function go(a,start,cur,out){ out.push(cur.slice()); for(let i=start;i<a.length;i++){ if(i>start&&a[i]===a[i-1]) continue; cur.push(a[i]); go(a,i+1,cur,out); cur.pop(); } }
function subsetsDup(a){ a=[...a].sort((x,y)=>x-y); const out=[]; go(a,0,[],out); return out; }`,
    cpp: `void go(vector<int>& a,int start,vector<int>& cur,vector<vector<int>>& out){ out.push_back(cur); for(int i=start;i<a.size();i++){ if(i>start&&a[i]==a[i-1]) continue; cur.push_back(a[i]); go(a,i+1,cur,out); cur.pop_back(); } }
vector<vector<int>> subsetsDup(vector<int>& in){ vector<int> a=in; sort(a.begin(),a.end()); vector<vector<int>> out; vector<int> cur; go(a,0,cur,out); return out; }`,
    java: `void go(int[] a,int start,List<Integer> cur,List<List<Integer>> out){ out.add(new ArrayList<>(cur)); for(int i=start;i<a.length;i++){ if(i>start&&a[i]==a[i-1]) continue; cur.add(a[i]); go(a,i+1,cur,out); cur.remove(cur.size()-1); } }
List<List<Integer>> subsetsDup(int[] in){ int[] a=in.clone(); Arrays.sort(a); List<List<Integer>> out=new ArrayList<>(); go(a,0,new ArrayList<>(),out); return out; }` } },

{ id: 'rec-combination-sum', sheet: 'A2Z 7.3 / SDE D8', title: 'Combination sum', entry: 'combinationSum', cmp: 'sortedDeep',
  tests: [['[2,3,6,7]', '7'], ['[2,3,5]', '8'], ['[2]', '1']], expected: ['[[2,2,3],[7]]', '[[2,2,2,2],[2,3,3],[3,5]]', '[]'],
  brute: { js: `function go(c,t,cur,seen,out){ if(t===0){ const s=cur.slice().sort((x,y)=>x-y); const k=s.join(','); if(!seen.has(k)){ seen.add(k); out.push(s); } return; } for(let i=0;i<c.length;i++){ if(c[i]<=t){ cur.push(c[i]); go(c,t-c[i],cur,seen,out); cur.pop(); } } }
function combinationSum(c,t){ const out=[]; go(c,t,[],new Set(),out); return out; }`,
    cpp: `void go(vector<int>& c,int t,vector<int>& cur,set<vector<int>>& seen){ if(t==0){ vector<int> s=cur; sort(s.begin(),s.end()); seen.insert(s); return; } for(int i=0;i<c.size();i++){ if(c[i]<=t){ cur.push_back(c[i]); go(c,t-c[i],cur,seen); cur.pop_back(); } } }
vector<vector<int>> combinationSum(vector<int>& c,int t){ set<vector<int>> seen; vector<int> cur; go(c,t,cur,seen); return vector<vector<int>>(seen.begin(),seen.end()); }`,
    java: `void go(int[] c,int t,List<Integer> cur,Set<List<Integer>> seen){ if(t==0){ List<Integer> s=new ArrayList<>(cur); Collections.sort(s); seen.add(s); return; } for(int i=0;i<c.length;i++){ if(c[i]<=t){ cur.add(c[i]); go(c,t-c[i],cur,seen); cur.remove(cur.size()-1); } } }
List<List<Integer>> combinationSum(int[] c,int t){ Set<List<Integer>> seen=new LinkedHashSet<>(); go(c,t,new ArrayList<>(),seen); return new ArrayList<>(seen); }` },
  optimal: { js: `function go(c,i,t,cur,out){ if(t===0){ out.push(cur.slice()); return; } if(i===c.length||t<0) return; cur.push(c[i]); go(c,i,t-c[i],cur,out); cur.pop(); go(c,i+1,t,cur,out); }
function combinationSum(c,t){ const out=[]; go(c,0,t,[],out); return out; }`,
    cpp: `void go(vector<int>& c,int i,int t,vector<int>& cur,vector<vector<int>>& out){ if(t==0){ out.push_back(cur); return; } if(i==c.size()||t<0) return; cur.push_back(c[i]); go(c,i,t-c[i],cur,out); cur.pop_back(); go(c,i+1,t,cur,out); }
vector<vector<int>> combinationSum(vector<int>& c,int t){ vector<vector<int>> out; vector<int> cur; go(c,0,t,cur,out); return out; }`,
    java: `void go(int[] c,int i,int t,List<Integer> cur,List<List<Integer>> out){ if(t==0){ out.add(new ArrayList<>(cur)); return; } if(i==c.length||t<0) return; cur.add(c[i]); go(c,i,t-c[i],cur,out); cur.remove(cur.size()-1); go(c,i+1,t,cur,out); }
List<List<Integer>> combinationSum(int[] c,int t){ List<List<Integer>> out=new ArrayList<>(); go(c,0,t,new ArrayList<>(),out); return out; }` } },

{ id: 'rec-permutations', sheet: 'A2Z 7.4 / SDE D12', title: 'Permutations: used-array vs swapping', entry: 'permute', cmp: 'sortedDeep',
  tests: [['[1,2,3]'], ['[0,1]'], ['[1]']], expected: ['[[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]]', '[[0,1],[1,0]]', '[[1]]'],
  brute: { js: `function go(a,cur,used,out){ if(cur.length===a.length){ out.push(cur.slice()); return; } for(let i=0;i<a.length;i++){ if(!used[i]){ used[i]=true; cur.push(a[i]); go(a,cur,used,out); cur.pop(); used[i]=false; } } }
function permute(a){ const out=[]; go(a,[],new Array(a.length).fill(false),out); return out; }`,
    cpp: `void go(vector<int>& a,vector<int>& cur,vector<bool>& used,vector<vector<int>>& out){ if(cur.size()==a.size()){ out.push_back(cur); return; } for(int i=0;i<a.size();i++){ if(!used[i]){ used[i]=true; cur.push_back(a[i]); go(a,cur,used,out); cur.pop_back(); used[i]=false; } } }
vector<vector<int>> permute(vector<int>& a){ vector<vector<int>> out; vector<int> cur; vector<bool> used(a.size(),false); go(a,cur,used,out); return out; }`,
    java: `void go(int[] a,List<Integer> cur,boolean[] used,List<List<Integer>> out){ if(cur.size()==a.length){ out.add(new ArrayList<>(cur)); return; } for(int i=0;i<a.length;i++){ if(!used[i]){ used[i]=true; cur.add(a[i]); go(a,cur,used,out); cur.remove(cur.size()-1); used[i]=false; } } }
List<List<Integer>> permute(int[] a){ List<List<Integer>> out=new ArrayList<>(); go(a,new ArrayList<>(),new boolean[a.length],out); return out; }` },
  optimal: { js: `function go(a,i,out){ if(i===a.length){ out.push(a.slice()); return; } for(let j=i;j<a.length;j++){ let t=a[i]; a[i]=a[j]; a[j]=t; go(a,i+1,out); t=a[i]; a[i]=a[j]; a[j]=t; } }
function permute(a){ const out=[]; go(a.slice(),0,out); return out; }`,
    cpp: `void go(vector<int>& a,int i,vector<vector<int>>& out){ if(i==a.size()){ out.push_back(a); return; } for(int j=i;j<a.size();j++){ swap(a[i],a[j]); go(a,i+1,out); swap(a[i],a[j]); } }
vector<vector<int>> permute(vector<int>& in){ vector<int> a=in; vector<vector<int>> out; go(a,0,out); return out; }`,
    java: `void go(int[] a,int i,List<List<Integer>> out){ if(i==a.length){ List<Integer> p=new ArrayList<>(); for(int x:a) p.add(x); out.add(p); return; } for(int j=i;j<a.length;j++){ int t=a[i]; a[i]=a[j]; a[j]=t; go(a,i+1,out); t=a[i]; a[i]=a[j]; a[j]=t; } }
List<List<Integer>> permute(int[] in){ int[] a=in.clone(); List<List<Integer>> out=new ArrayList<>(); go(a,0,out); return out; }` } },

{ id: 'rec-generate-parentheses', sheet: 'A2Z 7 / SDE D12', title: 'Generate parentheses: filter all vs backtracking', entry: 'generateParenthesis', cmp: 'sorted',
  tests: [['3'], ['1'], ['2']], expected: ['["((()))","(()())","(())()","()(())","()()()"]', '["()"]', '["(())","()()"]'],
  gen: 'n => [n]', sizes: [2, 3, 4, 5, 6, 7], complexity: { brute: 'O(2ⁿ)' },
  brute: { js: `function generateParenthesis(n){ const out=[]; for(let m=0;m<(1<<(2*n));m++){ let s='', bal=0, ok=true; for(let i=0;i<2*n;i++){ if(m&(1<<i)){ s+='('; bal++; } else { s+=')'; bal--; } if(bal<0){ ok=false; break; } } if(ok&&bal===0) out.push(s); } return out; }`,
    cpp: `vector<string> generateParenthesis(int n){ vector<string> out; for(int m=0;m<(1<<(2*n));m++){ string s=""; int bal=0; bool ok=true; for(int i=0;i<2*n;i++){ if(m&(1<<i)){ s+='('; bal++; } else { s+=')'; bal--; } if(bal<0){ ok=false; break; } } if(ok&&bal==0) out.push_back(s); } return out; }`,
    java: `List<String> generateParenthesis(int n){ List<String> out=new ArrayList<>(); for(int m=0;m<(1<<(2*n));m++){ StringBuilder s=new StringBuilder(); int bal=0; boolean ok=true; for(int i=0;i<2*n;i++){ if((m&(1<<i))!=0){ s.append('('); bal++; } else { s.append(')'); bal--; } if(bal<0){ ok=false; break; } } if(ok&&bal==0) out.add(s.toString()); } return out; }` },
  optimal: { js: `function go(s,open,close,n,out){ if(s.length===2*n){ out.push(s); return; } if(open<n) go(s+'(',open+1,close,n,out); if(close<open) go(s+')',open,close+1,n,out); }
function generateParenthesis(n){ const out=[]; go('',0,0,n,out); return out; }`,
    cpp: `void go(string s,int open,int close,int n,vector<string>& out){ if(s.size()==2*n){ out.push_back(s); return; } if(open<n) go(s+"(",open+1,close,n,out); if(close<open) go(s+")",open,close+1,n,out); }
vector<string> generateParenthesis(int n){ vector<string> out; go("",0,0,n,out); return out; }`,
    java: `void go(String s,int open,int close,int n,List<String> out){ if(s.length()==2*n){ out.add(s); return; } if(open<n) go(s+"(",open+1,close,n,out); if(close<open) go(s+")",open,close+1,n,out); }
List<String> generateParenthesis(int n){ List<String> out=new ArrayList<>(); go("",0,0,n,out); return out; }` } },

{ id: 'rec-letter-combinations', sheet: 'A2Z 7 / SDE D12', title: 'Letter combinations of a phone number', entry: 'letterCombinations', cmp: 'sorted',
  tests: [['"23"'], ['""'], ['"7"'], ['"92"']], expected: ['["ad","ae","af","bd","be","bf","cd","ce","cf"]', '[]', '["p","q","r","s"]', '["wa","wb","wc","xa","xb","xc","ya","yb","yc","za","zb","zc"]'],
  brute: { js: `function letters(d){ return ['','','abc','def','ghi','jkl','mno','pqrs','tuv','wxyz'][d.charCodeAt(0)-48]; }
function letterCombinations(digits){ if(digits.length===0) return []; let q=['']; for(let i=0;i<digits.length;i++){ const next=[]; const l=letters(digits[i]); for(const p of q){ for(let k=0;k<l.length;k++){ next.push(p+l[k]); } } q=next; } return q; }`,
    cpp: `string letters(char d){ string m[]={"","","abc","def","ghi","jkl","mno","pqrs","tuv","wxyz"}; return m[d-'0']; }
vector<string> letterCombinations(string digits){ if(digits.empty()) return {}; vector<string> q={""}; for(int i=0;i<digits.size();i++){ vector<string> next; string l=letters(digits[i]); for(string p: q){ for(int k=0;k<l.size();k++){ next.push_back(p+l[k]); } } q=next; } return q; }`,
    java: `String letters(char d){ String[] m={"","","abc","def","ghi","jkl","mno","pqrs","tuv","wxyz"}; return m[d-'0']; }
List<String> letterCombinations(String digits){ if(digits.isEmpty()) return new ArrayList<>(); List<String> q=new ArrayList<>(); q.add(""); for(int i=0;i<digits.length();i++){ List<String> next=new ArrayList<>(); String l=letters(digits.charAt(i)); for(String p: q){ for(int k=0;k<l.length();k++){ next.add(p+l.charAt(k)); } } q=next; } return q; }` },
  optimal: { js: `function letters(d){ return ['','','abc','def','ghi','jkl','mno','pqrs','tuv','wxyz'][d.charCodeAt(0)-48]; }
function go(d,i,cur,out){ if(i===d.length){ out.push(cur); return; } const l=letters(d[i]); for(let k=0;k<l.length;k++){ go(d,i+1,cur+l[k],out); } }
function letterCombinations(digits){ const out=[]; if(digits.length>0) go(digits,0,'',out); return out; }`,
    cpp: `string letters(char d){ string m[]={"","","abc","def","ghi","jkl","mno","pqrs","tuv","wxyz"}; return m[d-'0']; }
void go(string& d,int i,string cur,vector<string>& out){ if(i==d.size()){ out.push_back(cur); return; } string l=letters(d[i]); for(int k=0;k<l.size();k++){ go(d,i+1,cur+l[k],out); } }
vector<string> letterCombinations(string digits){ vector<string> out; if(!digits.empty()) go(digits,0,"",out); return out; }`,
    java: `String letters(char d){ String[] m={"","","abc","def","ghi","jkl","mno","pqrs","tuv","wxyz"}; return m[d-'0']; }
void go(String d,int i,String cur,List<String> out){ if(i==d.length()){ out.add(cur); return; } String l=letters(d.charAt(i)); for(int k=0;k<l.length();k++){ go(d,i+1,cur+l.charAt(k),out); } }
List<String> letterCombinations(String digits){ List<String> out=new ArrayList<>(); if(!digits.isEmpty()) go(digits,0,"",out); return out; }` } },

{ id: 'rec-n-queens', sheet: 'A2Z 7 / SDE D12', title: 'N-Queens (count): all permutations vs backtracking', entry: 'totalNQueens',
  tests: [['1'], ['4'], ['5'], ['6'], ['3']], expected: ['1', '2', '10', '4', '0'],
  gen: 'n => [n]', sizes: [4, 5, 6, 7, 8], complexity: { },
  brute: { js: `function check(p){ for(let i=0;i<p.length;i++){ for(let j=i+1;j<p.length;j++){ if(Math.abs(p[i]-p[j])===j-i) return false; } } return true; }
function perm(n,cur,used){ if(cur.length===n) return check(cur)?1:0; let c=0; for(let i=0;i<n;i++){ if(!used[i]){ used[i]=true; cur.push(i); c+=perm(n,cur,used); cur.pop(); used[i]=false; } } return c; }
function totalNQueens(n){ return perm(n,[],new Array(n).fill(false)); }`,
    cpp: `bool check(vector<int>& p){ for(int i=0;i<p.size();i++){ for(int j=i+1;j<p.size();j++){ if(abs(p[i]-p[j])==j-i) return false; } } return true; }
int perm(int n,vector<int>& cur,vector<bool>& used){ if(cur.size()==n) return check(cur)?1:0; int c=0; for(int i=0;i<n;i++){ if(!used[i]){ used[i]=true; cur.push_back(i); c+=perm(n,cur,used); cur.pop_back(); used[i]=false; } } return c; }
int totalNQueens(int n){ vector<int> cur; vector<bool> used(n,false); return perm(n,cur,used); }`,
    java: `boolean check(List<Integer> p){ for(int i=0;i<p.size();i++){ for(int j=i+1;j<p.size();j++){ if(Math.abs(p.get(i)-p.get(j))==j-i) return false; } } return true; }
int perm(int n,List<Integer> cur,boolean[] used){ if(cur.size()==n) return check(cur)?1:0; int c=0; for(int i=0;i<n;i++){ if(!used[i]){ used[i]=true; cur.add(i); c+=perm(n,cur,used); cur.remove(cur.size()-1); used[i]=false; } } return c; }
int totalNQueens(int n){ return perm(n,new ArrayList<>(),new boolean[n]); }` },
  optimal: { js: `function solve(r,n,cols,d1,d2){ if(r===n) return 1; let c=0; for(let i=0;i<n;i++){ if(!cols[i]&&!d1[r+i]&&!d2[r-i+n-1]){ cols[i]=d1[r+i]=d2[r-i+n-1]=true; c+=solve(r+1,n,cols,d1,d2); cols[i]=d1[r+i]=d2[r-i+n-1]=false; } } return c; }
function totalNQueens(n){ return solve(0,n,new Array(n).fill(false),new Array(2*n).fill(false),new Array(2*n).fill(false)); }`,
    cpp: `int solve(int r,int n,vector<int>& cols,vector<int>& d1,vector<int>& d2){ if(r==n) return 1; int c=0; for(int i=0;i<n;i++){ if(!cols[i]&&!d1[r+i]&&!d2[r-i+n-1]){ cols[i]=d1[r+i]=d2[r-i+n-1]=1; c+=solve(r+1,n,cols,d1,d2); cols[i]=d1[r+i]=d2[r-i+n-1]=0; } } return c; }
int totalNQueens(int n){ vector<int> cols(n,0), d1(2*n,0), d2(2*n,0); return solve(0,n,cols,d1,d2); }`,
    java: `int solve(int r,int n,boolean[] cols,boolean[] d1,boolean[] d2){ if(r==n) return 1; int c=0; for(int i=0;i<n;i++){ if(!cols[i]&&!d1[r+i]&&!d2[r-i+n-1]){ cols[i]=true; d1[r+i]=true; d2[r-i+n-1]=true; c+=solve(r+1,n,cols,d1,d2); cols[i]=false; d1[r+i]=false; d2[r-i+n-1]=false; } } return c; }
int totalNQueens(int n){ return solve(0,n,new boolean[n],new boolean[2*n],new boolean[2*n]); }` } },

{ id: 'rec-kth-permutation', sheet: 'A2Z 7 / SDE D12', title: 'K-th permutation sequence', entry: 'getPermutation',
  tests: [['3', '3'], ['4', '9'], ['3', '1'], ['1', '1'], ['4', '24']], expected: ['"213"', '"2314"', '"123"', '"1"', '"4321"'],
  brute: { js: `function go(n,cur,used,out){ if(cur.length===n){ out.push(cur); return; } for(let i=1;i<=n;i++){ if(!used[i]){ used[i]=true; go(n,cur+i,used,out); used[i]=false; } } }
function getPermutation(n,k){ const out=[]; go(n,'',new Array(n+1).fill(false),out); return out[k-1]; }`,
    cpp: `void go(int n,string cur,vector<bool>& used,vector<string>& out){ if(cur.size()==n){ out.push_back(cur); return; } for(int i=1;i<=n;i++){ if(!used[i]){ used[i]=true; go(n,cur+to_string(i),used,out); used[i]=false; } } }
string getPermutation(int n,int k){ vector<string> out; vector<bool> used(n+1,false); go(n,"",used,out); return out[k-1]; }`,
    java: `void go(int n,String cur,boolean[] used,List<String> out){ if(cur.length()==n){ out.add(cur); return; } for(int i=1;i<=n;i++){ if(!used[i]){ used[i]=true; go(n,cur+i,used,out); used[i]=false; } } }
String getPermutation(int n,int k){ List<String> out=new ArrayList<>(); go(n,"",new boolean[n+1],out); return out.get(k-1); }` },
  optimal: { js: `function getPermutation(n,k){ const nums=[], fact=[1]; for(let i=1;i<n;i++) fact.push(fact[i-1]*i); for(let i=1;i<=n;i++) nums.push(i); k--; let r=''; for(let i=n;i>=1;i--){ const idx=Math.floor(k/fact[i-1]); r+=nums[idx]; nums.splice(idx,1); k%=fact[i-1]; } return r; }`,
    cpp: `string getPermutation(int n,int k){ vector<int> nums, fact(n,1); for(int i=1;i<n;i++) fact[i]=fact[i-1]*i; for(int i=1;i<=n;i++) nums.push_back(i); k--; string r=""; for(int i=n;i>=1;i--){ int idx=k/fact[i-1]; r+=to_string(nums[idx]); nums.erase(nums.begin()+idx); k%=fact[i-1]; } return r; }`,
    java: `String getPermutation(int n,int k){ List<Integer> nums=new ArrayList<>(); int[] fact=new int[n]; fact[0]=1; for(int i=1;i<n;i++) fact[i]=fact[i-1]*i; for(int i=1;i<=n;i++) nums.add(i); k--; StringBuilder r=new StringBuilder(); for(int i=n;i>=1;i--){ int idx=k/fact[i-1]; r.append(nums.remove(idx)); k%=fact[i-1]; } return r.toString(); }` } },

{ id: 'rec-palindrome-partitioning', sheet: 'A2Z 7 / SDE D8', title: 'Palindrome partitioning', entry: 'partition', cmp: 'sortedDeep',
  tests: [['"aab"'], ['"a"'], ['"aba"']], expected: ['[["a","a","b"],["aa","b"]]', '[["a"]]', '[["a","b","a"],["aba"]]'],
  brute: { js: `function isPal(s){ for(let i=0,j=s.length-1;i<j;i++,j--){ if(s[i]!==s[j]) return false; } return true; }
function partition(s){ const n=s.length, out=[]; for(let m=0;m<(1<<(n-1));m++){ const parts=[]; let cur=s[0]; for(let i=1;i<n;i++){ if(m&(1<<(i-1))){ parts.push(cur); cur=s[i]; } else cur+=s[i]; } parts.push(cur); if(parts.every(isPal)) out.push(parts); } return out; }`,
    cpp: `bool isPal(string s){ for(int i=0,j=(int)s.size()-1;i<j;i++,j--){ if(s[i]!=s[j]) return false; } return true; }
vector<vector<string>> partition(string s){ int n=s.size(); vector<vector<string>> out; for(int m=0;m<(1<<(n-1));m++){ vector<string> parts; string cur(1,s[0]); for(int i=1;i<n;i++){ if(m&(1<<(i-1))){ parts.push_back(cur); cur=string(1,s[i]); } else cur+=s[i]; } parts.push_back(cur); bool ok=true; for(string& p: parts) if(!isPal(p)) ok=false; if(ok) out.push_back(parts); } return out; }`,
    java: `boolean isPal(String s){ for(int i=0,j=s.length()-1;i<j;i++,j--){ if(s.charAt(i)!=s.charAt(j)) return false; } return true; }
List<List<String>> partition(String s){ int n=s.length(); List<List<String>> out=new ArrayList<>(); for(int m=0;m<(1<<(n-1));m++){ List<String> parts=new ArrayList<>(); StringBuilder cur=new StringBuilder(); cur.append(s.charAt(0)); for(int i=1;i<n;i++){ if((m&(1<<(i-1)))!=0){ parts.add(cur.toString()); cur=new StringBuilder(); cur.append(s.charAt(i)); } else cur.append(s.charAt(i)); } parts.add(cur.toString()); boolean ok=true; for(String p: parts) if(!isPal(p)) ok=false; if(ok) out.add(parts); } return out; }` },
  optimal: { js: `function isPal(s,i,j){ while(i<j){ if(s[i]!==s[j]) return false; i++; j--; } return true; }
function go(s,start,cur,out){ if(start===s.length){ out.push(cur.slice()); return; } for(let e=start;e<s.length;e++){ if(isPal(s,start,e)){ cur.push(s.substring(start,e+1)); go(s,e+1,cur,out); cur.pop(); } } }
function partition(s){ const out=[]; go(s,0,[],out); return out; }`,
    cpp: `bool isPal(string& s,int i,int j){ while(i<j){ if(s[i]!=s[j]) return false; i++; j--; } return true; }
void go(string& s,int start,vector<string>& cur,vector<vector<string>>& out){ if(start==s.size()){ out.push_back(cur); return; } for(int e=start;e<s.size();e++){ if(isPal(s,start,e)){ cur.push_back(s.substr(start,e-start+1)); go(s,e+1,cur,out); cur.pop_back(); } } }
vector<vector<string>> partition(string s){ vector<vector<string>> out; vector<string> cur; go(s,0,cur,out); return out; }`,
    java: `boolean isPal(String s,int i,int j){ while(i<j){ if(s.charAt(i)!=s.charAt(j)) return false; i++; j--; } return true; }
void go(String s,int start,List<String> cur,List<List<String>> out){ if(start==s.length()){ out.add(new ArrayList<>(cur)); return; } for(int e=start;e<s.length();e++){ if(isPal(s,start,e)){ cur.add(s.substring(start,e+1)); go(s,e+1,cur,out); cur.remove(cur.size()-1); } } }
List<List<String>> partition(String s){ List<List<String>> out=new ArrayList<>(); go(s,0,new ArrayList<>(),out); return out; }` } },

{ id: 'rec-word-search', sheet: 'A2Z 7 / SDE D12', title: 'Word search: visited matrix vs in-place marking', entry: 'exist',
  tests: [['[["A","B","C","E"],["S","F","C","S"],["A","D","E","E"]]', '"ABCCED"'], ['[["A","B","C","E"],["S","F","C","S"],["A","D","E","E"]]', '"SEE"'], ['[["A","B","C","E"],["S","F","C","S"],["A","D","E","E"]]', '"ABCB"'], ['[["a"]]', '"a"']], expected: ['true', 'true', 'false', 'true'],
  brute: { js: `function dfs(b,vis,w,r,c,k){ if(k===w.length) return true; if(r<0||c<0||r>=b.length||c>=b[0].length||vis[r][c]||b[r][c]!==w[k]) return false; vis[r][c]=true; const ok=dfs(b,vis,w,r+1,c,k+1)||dfs(b,vis,w,r-1,c,k+1)||dfs(b,vis,w,r,c+1,k+1)||dfs(b,vis,w,r,c-1,k+1); vis[r][c]=false; return ok; }
function exist(b,w){ const vis=b.map(row=>row.map(()=>false)); for(let i=0;i<b.length;i++) for(let j=0;j<b[0].length;j++) if(dfs(b,vis,w,i,j,0)) return true; return false; }`,
    cpp: `bool dfs(vector<vector<char>>& b,vector<vector<bool>>& vis,string& w,int r,int c,int k){ if(k==w.size()) return true; if(r<0||c<0||r>=b.size()||c>=b[0].size()||vis[r][c]||b[r][c]!=w[k]) return false; vis[r][c]=true; bool ok=dfs(b,vis,w,r+1,c,k+1)||dfs(b,vis,w,r-1,c,k+1)||dfs(b,vis,w,r,c+1,k+1)||dfs(b,vis,w,r,c-1,k+1); vis[r][c]=false; return ok; }
bool exist(vector<vector<char>>& b,string w){ vector<vector<bool>> vis(b.size(),vector<bool>(b[0].size(),false)); for(int i=0;i<b.size();i++) for(int j=0;j<b[0].size();j++) if(dfs(b,vis,w,i,j,0)) return true; return false; }`,
    java: `boolean dfs(char[][] b,boolean[][] vis,String w,int r,int c,int k){ if(k==w.length()) return true; if(r<0||c<0||r>=b.length||c>=b[0].length||vis[r][c]||b[r][c]!=w.charAt(k)) return false; vis[r][c]=true; boolean ok=dfs(b,vis,w,r+1,c,k+1)||dfs(b,vis,w,r-1,c,k+1)||dfs(b,vis,w,r,c+1,k+1)||dfs(b,vis,w,r,c-1,k+1); vis[r][c]=false; return ok; }
boolean exist(char[][] b,String w){ boolean[][] vis=new boolean[b.length][b[0].length]; for(int i=0;i<b.length;i++) for(int j=0;j<b[0].length;j++) if(dfs(b,vis,w,i,j,0)) return true; return false; }` },
  optimal: { js: `function dfs(b,w,r,c,k){ if(k===w.length) return true; if(r<0||c<0||r>=b.length||c>=b[0].length||b[r][c]!==w[k]) return false; const t=b[r][c]; b[r][c]='#'; const ok=dfs(b,w,r+1,c,k+1)||dfs(b,w,r-1,c,k+1)||dfs(b,w,r,c+1,k+1)||dfs(b,w,r,c-1,k+1); b[r][c]=t; return ok; }
function exist(b,w){ for(let i=0;i<b.length;i++) for(let j=0;j<b[0].length;j++) if(dfs(b,w,i,j,0)) return true; return false; }`,
    cpp: `bool dfs(vector<vector<char>>& b,string& w,int r,int c,int k){ if(k==w.size()) return true; if(r<0||c<0||r>=b.size()||c>=b[0].size()||b[r][c]!=w[k]) return false; char t=b[r][c]; b[r][c]='#'; bool ok=dfs(b,w,r+1,c,k+1)||dfs(b,w,r-1,c,k+1)||dfs(b,w,r,c+1,k+1)||dfs(b,w,r,c-1,k+1); b[r][c]=t; return ok; }
bool exist(vector<vector<char>>& b,string w){ for(int i=0;i<b.size();i++) for(int j=0;j<b[0].size();j++) if(dfs(b,w,i,j,0)) return true; return false; }`,
    java: `boolean dfs(char[][] b,String w,int r,int c,int k){ if(k==w.length()) return true; if(r<0||c<0||r>=b.length||c>=b[0].length||b[r][c]!=w.charAt(k)) return false; char t=b[r][c]; b[r][c]='#'; boolean ok=dfs(b,w,r+1,c,k+1)||dfs(b,w,r-1,c,k+1)||dfs(b,w,r,c+1,k+1)||dfs(b,w,r,c-1,k+1); b[r][c]=t; return ok; }
boolean exist(char[][] b,String w){ for(int i=0;i<b.length;i++) for(int j=0;j<b[0].length;j++) if(dfs(b,w,i,j,0)) return true; return false; }` } },
];
