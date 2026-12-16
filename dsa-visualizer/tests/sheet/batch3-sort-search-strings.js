// Striver A2Z — sorting (step 2), binary search (step 4), strings (step 5)
const SORTED = 'n => [Array.from({length: n}, (_, i) => i * 2), -1]';
module.exports = [
{ id: 'sort-bubble-vs-merge', sheet: 'A2Z 2', title: 'Sort array: bubble sort vs merge sort', entry: 'sortArray',
  tests: [['[5,2,9,1,7,3]'], ['[1]'], ['[3,3,1,2,2]'], ['[9,8,7,6,5,4,3,2,1]']], expected: ['[1,2,3,5,7,9]', '[1]', '[1,2,2,3,3]', '[1,2,3,4,5,6,7,8,9]'],
  gen: 'n => [Array.from({length: n}, (_, i) => n - i)]', sizes: [8, 16, 32, 64, 128, 256, 512], complexity: { brute: 'O(n²)', optimal: 'O(n log n)' },
  brute: { js: `function sortArray(a){ for(let i=0;i<a.length;i++){ for(let j=0;j<a.length-1-i;j++){ if(a[j]>a[j+1]){ const t=a[j]; a[j]=a[j+1]; a[j+1]=t; } } } return a; }`,
    cpp: `vector<int> sortArray(vector<int>& a){ for(int i=0;i<a.size();i++){ for(int j=0;j<(int)a.size()-1-i;j++){ if(a[j]>a[j+1]){ int t=a[j]; a[j]=a[j+1]; a[j+1]=t; } } } return a; }`,
    java: `int[] sortArray(int[] a){ for(int i=0;i<a.length;i++){ for(int j=0;j<a.length-1-i;j++){ if(a[j]>a[j+1]){ int t=a[j]; a[j]=a[j+1]; a[j+1]=t; } } } return a; }` },
  optimal: { js: `function msort(a){ if(a.length<=1) return a; const m=a.length>>1; const l=msort(a.slice(0,m)), r=msort(a.slice(m)); const o=[]; let i=0,j=0; while(i<l.length&&j<r.length){ if(l[i]<=r[j]) o.push(l[i++]); else o.push(r[j++]); } while(i<l.length) o.push(l[i++]); while(j<r.length) o.push(r[j++]); return o; }
function sortArray(a){ return msort(a); }`,
    cpp: `vector<int> msort(vector<int> a){ if(a.size()<=1) return a; int m=a.size()/2; vector<int> l=msort(vector<int>(a.begin(),a.begin()+m)); vector<int> r=msort(vector<int>(a.begin()+m,a.end())); vector<int> o; int i=0,j=0; while(i<l.size()&&j<r.size()){ if(l[i]<=r[j]) o.push_back(l[i++]); else o.push_back(r[j++]); } while(i<l.size()) o.push_back(l[i++]); while(j<r.size()) o.push_back(r[j++]); return o; }
vector<int> sortArray(vector<int>& a){ return msort(a); }`,
    java: `int[] msort(int[] a){ if(a.length<=1) return a; int m=a.length/2; int[] l=msort(Arrays.copyOfRange(a,0,m)); int[] r=msort(Arrays.copyOfRange(a,m,a.length)); int[] o=new int[a.length]; int i=0,j=0,k=0; while(i<l.length&&j<r.length){ if(l[i]<=r[j]) o[k++]=l[i++]; else o[k++]=r[j++]; } while(i<l.length) o[k++]=l[i++]; while(j<r.length) o[k++]=r[j++]; return o; }
int[] sortArray(int[] a){ return msort(a.clone()); }` } },

{ id: 'sort-selection-vs-quick', sheet: 'A2Z 2', title: 'Sort array: selection sort vs quick sort', entry: 'sortArray',
  tests: [['[4,1,3,9,7]'], ['[10,9,8,7]'], ['[2,2,2]'], ['[1,2,3,4]']], expected: ['[1,3,4,7,9]', '[7,8,9,10]', '[2,2,2]', '[1,2,3,4]'],
  gen: 'n => [Array.from({length: n}, (_, i) => (i * 7919) % 10007)]', sizes: [16, 32, 64, 128, 256, 512, 1024], complexity: { brute: 'O(n²)', optimal: 'O(n log n)' },
  brute: { js: `function sortArray(a){ for(let i=0;i<a.length-1;i++){ let mi=i; for(let j=i+1;j<a.length;j++){ if(a[j]<a[mi]) mi=j; } const t=a[i]; a[i]=a[mi]; a[mi]=t; } return a; }`,
    cpp: `vector<int> sortArray(vector<int>& a){ for(int i=0;i<(int)a.size()-1;i++){ int mi=i; for(int j=i+1;j<a.size();j++){ if(a[j]<a[mi]) mi=j; } int t=a[i]; a[i]=a[mi]; a[mi]=t; } return a; }`,
    java: `int[] sortArray(int[] a){ for(int i=0;i<a.length-1;i++){ int mi=i; for(int j=i+1;j<a.length;j++){ if(a[j]<a[mi]) mi=j; } int t=a[i]; a[i]=a[mi]; a[mi]=t; } return a; }` },
  optimal: { js: `function quick(a,lo,hi){ if(lo>=hi) return; const p=a[hi]; let i=lo; for(let j=lo;j<hi;j++){ if(a[j]<p){ const t=a[i]; a[i]=a[j]; a[j]=t; i++; } } const t=a[i]; a[i]=a[hi]; a[hi]=t; quick(a,lo,i-1); quick(a,i+1,hi); }
function sortArray(a){ quick(a,0,a.length-1); return a; }`,
    cpp: `void quick(vector<int>& a,int lo,int hi){ if(lo>=hi) return; int p=a[hi]; int i=lo; for(int j=lo;j<hi;j++){ if(a[j]<p){ int t=a[i]; a[i]=a[j]; a[j]=t; i++; } } int t=a[i]; a[i]=a[hi]; a[hi]=t; quick(a,lo,i-1); quick(a,i+1,hi); }
vector<int> sortArray(vector<int>& a){ quick(a,0,(int)a.size()-1); return a; }`,
    java: `void quick(int[] a,int lo,int hi){ if(lo>=hi) return; int p=a[hi]; int i=lo; for(int j=lo;j<hi;j++){ if(a[j]<p){ int t=a[i]; a[i]=a[j]; a[j]=t; i++; } } int t=a[i]; a[i]=a[hi]; a[hi]=t; quick(a,lo,i-1); quick(a,i+1,hi); }
int[] sortArray(int[] a){ quick(a,0,a.length-1); return a; }` } },

{ id: 'bs-lower-bound', sheet: 'A2Z 4.1', title: 'Lower bound', entry: 'lowerBound',
  tests: [['[1,2,3,3,5,8,8,10,10,11]', '9'], ['[1,2,2,3]', '2'], ['[1,2,3]', '4'], ['[1,2,3]', '0']], expected: ['7', '1', '3', '0'],
  gen: 'n => [Array.from({length: n}, (_, i) => i * 2), n * 10]', sizes: [8, 16, 32, 64, 128, 256, 512, 1024, 2048], complexity: { brute: 'O(n)', optimal: 'O(log n)' },
  brute: { js: `function lowerBound(a,t){ for(let i=0;i<a.length;i++){ if(a[i]>=t) return i; } return a.length; }`,
    cpp: `int lowerBound(vector<int>& a,int t){ for(int i=0;i<a.size();i++){ if(a[i]>=t) return i; } return a.size(); }`,
    java: `int lowerBound(int[] a,int t){ for(int i=0;i<a.length;i++){ if(a[i]>=t) return i; } return a.length; }` },
  optimal: { js: `function lowerBound(a,t){ let lo=0,hi=a.length; while(lo<hi){ const mid=(lo+hi)>>1; if(a[mid]>=t) hi=mid; else lo=mid+1; } return lo; }`,
    cpp: `int lowerBound(vector<int>& a,int t){ int lo=0,hi=a.size(); while(lo<hi){ int mid=lo+(hi-lo)/2; if(a[mid]>=t) hi=mid; else lo=mid+1; } return lo; }`,
    java: `int lowerBound(int[] a,int t){ int lo=0,hi=a.length; while(lo<hi){ int mid=lo+(hi-lo)/2; if(a[mid]>=t) hi=mid; else lo=mid+1; } return lo; }` } },

{ id: 'bs-first-last-position', sheet: 'A2Z 4.1 / SDE D9', title: 'First and last position of element', entry: 'searchRange',
  tests: [['[5,7,7,8,8,10]', '8'], ['[5,7,7,8,8,10]', '6'], ['[]', '0'], ['[2,2,2]', '2']], expected: ['[3,4]', '[-1,-1]', '[-1,-1]', '[0,2]'],
  brute: { js: `function searchRange(a,t){ let f=-1,l=-1; for(let i=0;i<a.length;i++){ if(a[i]===t){ if(f===-1) f=i; l=i; } } return [f,l]; }`,
    cpp: `vector<int> searchRange(vector<int>& a,int t){ int f=-1,l=-1; for(int i=0;i<a.size();i++){ if(a[i]==t){ if(f==-1) f=i; l=i; } } return {f,l}; }`,
    java: `int[] searchRange(int[] a,int t){ int f=-1,l=-1; for(int i=0;i<a.length;i++){ if(a[i]==t){ if(f==-1) f=i; l=i; } } return new int[]{f,l}; }` },
  optimal: { js: `function bound(a,t,upper){ let lo=0,hi=a.length; while(lo<hi){ const mid=(lo+hi)>>1; if(a[mid]<t||(upper&&a[mid]===t)) lo=mid+1; else hi=mid; } return lo; }
function searchRange(a,t){ const f=bound(a,t,false); if(f===a.length||a[f]!==t) return [-1,-1]; return [f,bound(a,t,true)-1]; }`,
    cpp: `int bound(vector<int>& a,int t,bool upper){ int lo=0,hi=a.size(); while(lo<hi){ int mid=lo+(hi-lo)/2; if(a[mid]<t||(upper&&a[mid]==t)) lo=mid+1; else hi=mid; } return lo; }
vector<int> searchRange(vector<int>& a,int t){ int f=bound(a,t,false); if(f==a.size()||a[f]!=t) return {-1,-1}; return {f,bound(a,t,true)-1}; }`,
    java: `int bound(int[] a,int t,boolean upper){ int lo=0,hi=a.length; while(lo<hi){ int mid=lo+(hi-lo)/2; if(a[mid]<t||(upper&&a[mid]==t)) lo=mid+1; else hi=mid; } return lo; }
int[] searchRange(int[] a,int t){ int f=bound(a,t,false); if(f==a.length||a[f]!=t) return new int[]{-1,-1}; return new int[]{f,bound(a,t,true)-1}; }` } },

{ id: 'bs-search-rotated', sheet: 'A2Z 4.2 / SDE D9', title: 'Search in rotated sorted array', entry: 'searchRotated',
  tests: [['[4,5,6,7,0,1,2]', '0'], ['[4,5,6,7,0,1,2]', '3'], ['[1]', '0'], ['[3,1]', '1'], ['[5,1,3]', '5']], expected: ['4', '-1', '-1', '1', '0'],
  gen: 'n => [Array.from({length: n}, (_, i) => (i + Math.floor(n / 3)) % n * 2), -1]', sizes: [8, 16, 32, 64, 128, 256, 512, 1024], complexity: { brute: 'O(n)', optimal: 'O(log n)' },
  brute: { js: `function searchRotated(a,t){ for(let i=0;i<a.length;i++){ if(a[i]===t) return i; } return -1; }`,
    cpp: `int searchRotated(vector<int>& a,int t){ for(int i=0;i<a.size();i++){ if(a[i]==t) return i; } return -1; }`,
    java: `int searchRotated(int[] a,int t){ for(int i=0;i<a.length;i++){ if(a[i]==t) return i; } return -1; }` },
  optimal: { js: `function searchRotated(a,t){ let lo=0,hi=a.length-1; while(lo<=hi){ const mid=(lo+hi)>>1; if(a[mid]===t) return mid; if(a[lo]<=a[mid]){ if(a[lo]<=t&&t<a[mid]) hi=mid-1; else lo=mid+1; } else { if(a[mid]<t&&t<=a[hi]) lo=mid+1; else hi=mid-1; } } return -1; }`,
    cpp: `int searchRotated(vector<int>& a,int t){ int lo=0,hi=(int)a.size()-1; while(lo<=hi){ int mid=lo+(hi-lo)/2; if(a[mid]==t) return mid; if(a[lo]<=a[mid]){ if(a[lo]<=t&&t<a[mid]) hi=mid-1; else lo=mid+1; } else { if(a[mid]<t&&t<=a[hi]) lo=mid+1; else hi=mid-1; } } return -1; }`,
    java: `int searchRotated(int[] a,int t){ int lo=0,hi=a.length-1; while(lo<=hi){ int mid=lo+(hi-lo)/2; if(a[mid]==t) return mid; if(a[lo]<=a[mid]){ if(a[lo]<=t&&t<a[mid]) hi=mid-1; else lo=mid+1; } else { if(a[mid]<t&&t<=a[hi]) lo=mid+1; else hi=mid-1; } } return -1; }` } },

{ id: 'bs-find-min-rotated', sheet: 'A2Z 4.2 / SDE D9', title: 'Minimum in rotated sorted array', entry: 'findMin',
  tests: [['[3,4,5,1,2]'], ['[4,5,6,7,0,1,2]'], ['[11,13,15,17]'], ['[2,1]']], expected: ['1', '0', '11', '1'],
  gen: 'n => [Array.from({length: n}, (_, i) => (i + Math.floor(n / 3)) % n)]', sizes: [8, 16, 32, 64, 128, 256, 512, 1024], complexity: { brute: 'O(n)', optimal: 'O(log n)' },
  brute: { js: `function findMin(a){ let m=a[0]; for(let i=1;i<a.length;i++){ if(a[i]<m) m=a[i]; } return m; }`,
    cpp: `int findMin(vector<int>& a){ int m=a[0]; for(int i=1;i<a.size();i++){ if(a[i]<m) m=a[i]; } return m; }`,
    java: `int findMin(int[] a){ int m=a[0]; for(int i=1;i<a.length;i++){ if(a[i]<m) m=a[i]; } return m; }` },
  optimal: { js: `function findMin(a){ let lo=0,hi=a.length-1; while(lo<hi){ const mid=(lo+hi)>>1; if(a[mid]>a[hi]) lo=mid+1; else hi=mid; } return a[lo]; }`,
    cpp: `int findMin(vector<int>& a){ int lo=0,hi=(int)a.size()-1; while(lo<hi){ int mid=lo+(hi-lo)/2; if(a[mid]>a[hi]) lo=mid+1; else hi=mid; } return a[lo]; }`,
    java: `int findMin(int[] a){ int lo=0,hi=a.length-1; while(lo<hi){ int mid=lo+(hi-lo)/2; if(a[mid]>a[hi]) lo=mid+1; else hi=mid; } return a[lo]; }` } },

{ id: 'bs-peak-element', sheet: 'A2Z 4.3', title: 'Find peak element', entry: 'findPeak',
  tests: [['[1,2,3,1]'], ['[3,2,1]'], ['[1,2,3]'], ['[1,5,2,1]'], ['[7]']], expected: ['2', '0', '2', '1', '0'],
  gen: 'n => [Array.from({length: n}, (_, i) => i < n / 2 ? i : n - i)]', sizes: [8, 16, 32, 64, 128, 256, 512, 1024], complexity: { brute: 'O(n)', optimal: 'O(log n)' },
  brute: { js: `function findPeak(a){ for(let i=0;i<a.length;i++){ const l=i===0?-Infinity:a[i-1], r=i===a.length-1?-Infinity:a[i+1]; if(a[i]>l&&a[i]>r) return i; } return -1; }`,
    cpp: `int findPeak(vector<int>& a){ for(int i=0;i<a.size();i++){ long long l=i==0?LLONG_MIN:a[i-1], r=i==(int)a.size()-1?LLONG_MIN:a[i+1]; if(a[i]>l&&a[i]>r) return i; } return -1; }`,
    java: `int findPeak(int[] a){ for(int i=0;i<a.length;i++){ long l=i==0?Long.MIN_VALUE:a[i-1], r=i==a.length-1?Long.MIN_VALUE:a[i+1]; if(a[i]>l&&a[i]>r) return i; } return -1; }` },
  optimal: { js: `function findPeak(a){ let lo=0,hi=a.length-1; while(lo<hi){ const mid=(lo+hi)>>1; if(a[mid]<a[mid+1]) lo=mid+1; else hi=mid; } return lo; }`,
    cpp: `int findPeak(vector<int>& a){ int lo=0,hi=(int)a.size()-1; while(lo<hi){ int mid=lo+(hi-lo)/2; if(a[mid]<a[mid+1]) lo=mid+1; else hi=mid; } return lo; }`,
    java: `int findPeak(int[] a){ int lo=0,hi=a.length-1; while(lo<hi){ int mid=lo+(hi-lo)/2; if(a[mid]<a[mid+1]) lo=mid+1; else hi=mid; } return lo; }` } },

{ id: 'bs-sqrt', sheet: 'A2Z 4.4', title: 'Square root (floor)', entry: 'mySqrt',
  tests: [['4'], ['8'], ['0'], ['1'], ['2147395599']], expected: ['2', '2', '0', '1', '46339'],
  gen: 'n => [n * n + 5]', sizes: [8, 16, 32, 64, 128, 256, 512, 1024], complexity: { brute: 'O(n)', optimal: 'O(log n)' },
  brute: { js: `function mySqrt(x){ let r=0; while((r+1)*(r+1)<=x){ r++; } return r; }`,
    cpp: `int mySqrt(int x){ long long r=0; while((r+1)*(r+1)<=x){ r++; } return (int)r; }`,
    java: `int mySqrt(int x){ long r=0; while((r+1)*(r+1)<=x){ r++; } return (int)r; }` },
  optimal: { js: `function mySqrt(x){ let lo=0,hi=x,ans=0; while(lo<=hi){ const mid=Math.floor((lo+hi)/2); if(mid*mid<=x){ ans=mid; lo=mid+1; } else hi=mid-1; } return ans; }`,
    cpp: `int mySqrt(int x){ long long lo=0,hi=x,ans=0; while(lo<=hi){ long long mid=(lo+hi)/2; if(mid*mid<=x){ ans=mid; lo=mid+1; } else hi=mid-1; } return (int)ans; }`,
    java: `int mySqrt(int x){ long lo=0,hi=x,ans=0; while(lo<=hi){ long mid=(lo+hi)/2; if(mid*mid<=x){ ans=mid; lo=mid+1; } else hi=mid-1; } return (int)ans; }` } },

{ id: 'bs-koko-bananas', sheet: 'A2Z 4.5 / SDE D9', title: 'Koko eating bananas (binary search on answer)', entry: 'minEatingSpeed',
  tests: [['[3,6,7,11]', '8'], ['[30,11,23,4,20]', '5'], ['[30,11,23,4,20]', '6'], ['[5]', '5']], expected: ['4', '30', '23', '1'],
  gen: 'n => [Array.from({length: 8}, (_, i) => n * (i + 1)), 8]', sizes: [8, 16, 32, 64, 128, 256, 512], complexity: { brute: 'O(n)', optimal: 'O(log n)' },
  brute: { js: `function minEatingSpeed(p,h){ let mx=0; for(const x of p) if(x>mx) mx=x; for(let k=1;k<=mx;k++){ let hrs=0; for(let i=0;i<p.length;i++){ hrs+=Math.ceil(p[i]/k); } if(hrs<=h) return k; } return mx; }`,
    cpp: `int minEatingSpeed(vector<int>& p,int h){ int mx=0; for(int x:p) if(x>mx) mx=x; for(int k=1;k<=mx;k++){ long long hrs=0; for(int i=0;i<p.size();i++){ hrs+=(p[i]+k-1)/k; } if(hrs<=h) return k; } return mx; }`,
    java: `int minEatingSpeed(int[] p,int h){ int mx=0; for(int x:p) if(x>mx) mx=x; for(int k=1;k<=mx;k++){ long hrs=0; for(int i=0;i<p.length;i++){ hrs+=(p[i]+k-1)/k; } if(hrs<=h) return k; } return mx; }` },
  optimal: { js: `function hours(p,k){ let s=0; for(let i=0;i<p.length;i++){ s+=Math.ceil(p[i]/k); } return s; }
function minEatingSpeed(p,h){ let lo=1,hi=0; for(const x of p) if(x>hi) hi=x; while(lo<hi){ const mid=(lo+hi)>>1; if(hours(p,mid)<=h) hi=mid; else lo=mid+1; } return lo; }`,
    cpp: `long long hours(vector<int>& p,int k){ long long s=0; for(int i=0;i<p.size();i++){ s+=(p[i]+k-1)/k; } return s; }
int minEatingSpeed(vector<int>& p,int h){ int lo=1,hi=0; for(int x:p) if(x>hi) hi=x; while(lo<hi){ int mid=lo+(hi-lo)/2; if(hours(p,mid)<=h) hi=mid; else lo=mid+1; } return lo; }`,
    java: `long hours(int[] p,int k){ long s=0; for(int i=0;i<p.length;i++){ s+=(p[i]+k-1)/k; } return s; }
int minEatingSpeed(int[] p,int h){ int lo=1,hi=0; for(int x:p) if(x>hi) hi=x; while(lo<hi){ int mid=lo+(hi-lo)/2; if(hours(p,mid)<=h) hi=mid; else lo=mid+1; } return lo; }` } },

{ id: 'bs-ship-capacity', sheet: 'A2Z 4.5 / SDE D9', title: 'Capacity to ship packages within D days', entry: 'shipWithinDays',
  tests: [['[1,2,3,4,5,6,7,8,9,10]', '5'], ['[3,2,2,4,1,4]', '3'], ['[1,2,3,1,1]', '4'], ['[10]', '1']], expected: ['15', '6', '3', '10'],
  brute: { js: `function shipWithinDays(w,d){ let mx=0,sum=0; for(const x of w){ if(x>mx) mx=x; sum+=x; } for(let cap=mx;cap<=sum;cap++){ let days=1,load=0; for(let i=0;i<w.length;i++){ if(load+w[i]>cap){ days++; load=0; } load+=w[i]; } if(days<=d) return cap; } return sum; }`,
    cpp: `int shipWithinDays(vector<int>& w,int d){ int mx=0,sum=0; for(int x:w){ if(x>mx) mx=x; sum+=x; } for(int cap=mx;cap<=sum;cap++){ int days=1,load=0; for(int i=0;i<w.size();i++){ if(load+w[i]>cap){ days++; load=0; } load+=w[i]; } if(days<=d) return cap; } return sum; }`,
    java: `int shipWithinDays(int[] w,int d){ int mx=0,sum=0; for(int x:w){ if(x>mx) mx=x; sum+=x; } for(int cap=mx;cap<=sum;cap++){ int days=1,load=0; for(int i=0;i<w.length;i++){ if(load+w[i]>cap){ days++; load=0; } load+=w[i]; } if(days<=d) return cap; } return sum; }` },
  optimal: { js: `function daysNeeded(w,cap){ let days=1,load=0; for(let i=0;i<w.length;i++){ if(load+w[i]>cap){ days++; load=0; } load+=w[i]; } return days; }
function shipWithinDays(w,d){ let lo=0,hi=0; for(const x of w){ if(x>lo) lo=x; hi+=x; } while(lo<hi){ const mid=(lo+hi)>>1; if(daysNeeded(w,mid)<=d) hi=mid; else lo=mid+1; } return lo; }`,
    cpp: `int daysNeeded(vector<int>& w,int cap){ int days=1,load=0; for(int i=0;i<w.size();i++){ if(load+w[i]>cap){ days++; load=0; } load+=w[i]; } return days; }
int shipWithinDays(vector<int>& w,int d){ int lo=0,hi=0; for(int x:w){ if(x>lo) lo=x; hi+=x; } while(lo<hi){ int mid=lo+(hi-lo)/2; if(daysNeeded(w,mid)<=d) hi=mid; else lo=mid+1; } return lo; }`,
    java: `int daysNeeded(int[] w,int cap){ int days=1,load=0; for(int i=0;i<w.length;i++){ if(load+w[i]>cap){ days++; load=0; } load+=w[i]; } return days; }
int shipWithinDays(int[] w,int d){ int lo=0,hi=0; for(int x:w){ if(x>lo) lo=x; hi+=x; } while(lo<hi){ int mid=lo+(hi-lo)/2; if(daysNeeded(w,mid)<=d) hi=mid; else lo=mid+1; } return lo; }` } },

{ id: 'bs-aggressive-cows', sheet: 'A2Z 4.5 / SDE D9', title: 'Aggressive cows', entry: 'aggressiveCows',
  tests: [['[0,3,4,7,10,9]', '4'], ['[1,2,3]', '2'], ['[1,2,4,8,9]', '3'], ['[5,17,100,11]', '2']], expected: ['3', '2', '3', '95'],
  brute: { js: `function ok(s,cows,d){ let cnt=1,last=s[0]; for(let i=1;i<s.length;i++){ if(s[i]-last>=d){ cnt++; last=s[i]; } } return cnt>=cows; }
function aggressiveCows(stalls,cows){ const s=[...stalls].sort((a,b)=>a-b); let best=0; for(let d=1;d<=s[s.length-1]-s[0];d++){ if(ok(s,cows,d)) best=d; else break; } return best; }`,
    cpp: `bool ok(vector<int>& s,int cows,int d){ int cnt=1,last=s[0]; for(int i=1;i<s.size();i++){ if(s[i]-last>=d){ cnt++; last=s[i]; } } return cnt>=cows; }
int aggressiveCows(vector<int>& stalls,int cows){ vector<int> s=stalls; sort(s.begin(),s.end()); int best=0; for(int d=1;d<=s.back()-s[0];d++){ if(ok(s,cows,d)) best=d; else break; } return best; }`,
    java: `boolean ok(int[] s,int cows,int d){ int cnt=1,last=s[0]; for(int i=1;i<s.length;i++){ if(s[i]-last>=d){ cnt++; last=s[i]; } } return cnt>=cows; }
int aggressiveCows(int[] stalls,int cows){ int[] s=stalls.clone(); Arrays.sort(s); int best=0; for(int d=1;d<=s[s.length-1]-s[0];d++){ if(ok(s,cows,d)) best=d; else break; } return best; }` },
  optimal: { js: `function ok(s,cows,d){ let cnt=1,last=s[0]; for(let i=1;i<s.length;i++){ if(s[i]-last>=d){ cnt++; last=s[i]; } } return cnt>=cows; }
function aggressiveCows(stalls,cows){ const s=[...stalls].sort((a,b)=>a-b); let lo=1,hi=s[s.length-1]-s[0],best=0; while(lo<=hi){ const mid=(lo+hi)>>1; if(ok(s,cows,mid)){ best=mid; lo=mid+1; } else hi=mid-1; } return best; }`,
    cpp: `bool ok(vector<int>& s,int cows,int d){ int cnt=1,last=s[0]; for(int i=1;i<s.size();i++){ if(s[i]-last>=d){ cnt++; last=s[i]; } } return cnt>=cows; }
int aggressiveCows(vector<int>& stalls,int cows){ vector<int> s=stalls; sort(s.begin(),s.end()); int lo=1,hi=s.back()-s[0],best=0; while(lo<=hi){ int mid=lo+(hi-lo)/2; if(ok(s,cows,mid)){ best=mid; lo=mid+1; } else hi=mid-1; } return best; }`,
    java: `boolean ok(int[] s,int cows,int d){ int cnt=1,last=s[0]; for(int i=1;i<s.length;i++){ if(s[i]-last>=d){ cnt++; last=s[i]; } } return cnt>=cows; }
int aggressiveCows(int[] stalls,int cows){ int[] s=stalls.clone(); Arrays.sort(s); int lo=1,hi=s[s.length-1]-s[0],best=0; while(lo<=hi){ int mid=lo+(hi-lo)/2; if(ok(s,cows,mid)){ best=mid; lo=mid+1; } else hi=mid-1; } return best; }` } },

{ id: 'bs-median-two-sorted', sheet: 'A2Z 4.6 / SDE D9', title: 'Median of two sorted arrays', entry: 'findMedian',
  tests: [['[1,3]', '[2]'], ['[1,2]', '[3,4]'], ['[]', '[1]'], ['[0,0]', '[0,0]'], ['[1,3,8,9,15]', '[7,11,18,19,21,25]']], expected: ['2', '2.5', '1', '0', '11'],
  brute: { js: `function findMedian(a,b){ const m=[]; let i=0,j=0; while(i<a.length||j<b.length){ if(j>=b.length||(i<a.length&&a[i]<=b[j])) m.push(a[i++]); else m.push(b[j++]); } const n=m.length; return n%2===1?m[(n-1)/2]:(m[n/2-1]+m[n/2])/2; }`,
    cpp: `double findMedian(vector<int>& a,vector<int>& b){ vector<int> m; int i=0,j=0; while(i<a.size()||j<b.size()){ if(j>=b.size()||(i<a.size()&&a[i]<=b[j])) m.push_back(a[i++]); else m.push_back(b[j++]); } int n=m.size(); return n%2==1?m[(n-1)/2]:(m[n/2-1]+m[n/2])/2.0; }`,
    java: `double findMedian(int[] a,int[] b){ int[] m=new int[a.length+b.length]; int i=0,j=0,k=0; while(i<a.length||j<b.length){ if(j>=b.length||(i<a.length&&a[i]<=b[j])) m[k++]=a[i++]; else m[k++]=b[j++]; } int n=m.length; return n%2==1?m[(n-1)/2]:(m[n/2-1]+m[n/2])/2.0; }` },
  optimal: { js: `function findMedian(a,b){ if(a.length>b.length) return findMedian(b,a); const n=a.length,m=b.length; let lo=0,hi=n; const half=Math.floor((n+m+1)/2); while(lo<=hi){ const i=Math.floor((lo+hi)/2), j=half-i; const l1=i===0?-Infinity:a[i-1], r1=i===n?Infinity:a[i], l2=j===0?-Infinity:b[j-1], r2=j===m?Infinity:b[j]; if(l1<=r2&&l2<=r1){ if((n+m)%2===1) return Math.max(l1,l2); return (Math.max(l1,l2)+Math.min(r1,r2))/2; } else if(l1>r2) hi=i-1; else lo=i+1; } return 0; }`,
    cpp: `double findMedian(vector<int> a,vector<int> b){ if(a.size()>b.size()) return findMedian(b,a); int n=a.size(),m=b.size(); int lo=0,hi=n; int half=(n+m+1)/2; while(lo<=hi){ int i=(lo+hi)/2, j=half-i; long long l1=i==0?LLONG_MIN:a[i-1], r1=i==n?LLONG_MAX:a[i], l2=j==0?LLONG_MIN:b[j-1], r2=j==m?LLONG_MAX:b[j]; if(l1<=r2&&l2<=r1){ if((n+m)%2==1) return (double)max(l1,l2); return ((double)max(l1,l2)+(double)min(r1,r2))/2.0; } else if(l1>r2) hi=i-1; else lo=i+1; } return 0; }`,
    java: `double findMedian(int[] a,int[] b){ if(a.length>b.length) return findMedian(b,a); int n=a.length,m=b.length; int lo=0,hi=n; int half=(n+m+1)/2; while(lo<=hi){ int i=(lo+hi)/2, j=half-i; long l1=i==0?Long.MIN_VALUE:a[i-1], r1=i==n?Long.MAX_VALUE:a[i], l2=j==0?Long.MIN_VALUE:b[j-1], r2=j==m?Long.MAX_VALUE:b[j]; if(l1<=r2&&l2<=r1){ if((n+m)%2==1) return (double)Math.max(l1,l2); return ((double)Math.max(l1,l2)+(double)Math.min(r1,r2))/2.0; } else if(l1>r2) hi=i-1; else lo=i+1; } return 0; }` } },

{ id: 'str-reverse-words', sheet: 'A2Z 5.1', title: 'Reverse words in a string', entry: 'reverseWords',
  tests: [['"the sky is blue"'], ['"  hello world  "'], ['"a good   example"'], ['"one"']], expected: ['"blue is sky the"', '"world hello"', '"example good a"', '"one"'],
  brute: { js: `function reverseWords(s){ const w=[]; let cur=''; for(let i=0;i<s.length;i++){ if(s[i]===' '){ if(cur.length>0){ w.push(cur); cur=''; } } else cur+=s[i]; } if(cur.length>0) w.push(cur); let r=''; for(let i=w.length-1;i>=0;i--){ r+=w[i]; if(i>0) r+=' '; } return r; }`,
    cpp: `string reverseWords(string s){ vector<string> w; string cur=""; for(int i=0;i<s.size();i++){ if(s[i]==' '){ if(cur.size()>0){ w.push_back(cur); cur=""; } } else cur+=s[i]; } if(cur.size()>0) w.push_back(cur); string r=""; for(int i=(int)w.size()-1;i>=0;i--){ r+=w[i]; if(i>0) r+=" "; } return r; }`,
    java: `String reverseWords(String s){ List<String> w=new ArrayList<>(); StringBuilder cur=new StringBuilder(); for(int i=0;i<s.length();i++){ if(s.charAt(i)==' '){ if(cur.length()>0){ w.add(cur.toString()); cur.setLength(0); } } else cur.append(s.charAt(i)); } if(cur.length()>0) w.add(cur.toString()); StringBuilder r=new StringBuilder(); for(int i=w.size()-1;i>=0;i--){ r.append(w.get(i)); if(i>0) r.append(' '); } return r.toString(); }` },
  optimal: { js: `function reverseWords(s){ let r='', i=s.length-1; while(i>=0){ while(i>=0&&s[i]===' ') i--; if(i<0) break; let j=i; while(i>=0&&s[i]!==' ') i--; if(r.length>0) r+=' '; r+=s.substring(i+1,j+1); } return r; }`,
    cpp: `string reverseWords(string s){ string r=""; int i=(int)s.size()-1; while(i>=0){ while(i>=0&&s[i]==' ') i--; if(i<0) break; int j=i; while(i>=0&&s[i]!=' ') i--; if(r.size()>0) r+=" "; r+=s.substr(i+1,j-i); } return r; }`,
    java: `String reverseWords(String s){ StringBuilder r=new StringBuilder(); int i=s.length()-1; while(i>=0){ while(i>=0&&s.charAt(i)==' ') i--; if(i<0) break; int j=i; while(i>=0&&s.charAt(i)!=' ') i--; if(r.length()>0) r.append(' '); r.append(s, i+1, j+1); } return r.toString(); }` } },

{ id: 'str-largest-odd', sheet: 'A2Z 5.1', title: 'Largest odd number in string', entry: 'largestOdd',
  tests: [['"52"'], ['"4206"'], ['"35427"'], ['"8"']], expected: ['"5"', '""', '"35427"', '""'],
  brute: { js: `function largestOdd(s){ for(let len=s.length;len>=1;len--){ const sub=s.substring(0,len); if((sub.charCodeAt(len-1)-48)%2===1) return sub; } return ''; }`,
    cpp: `string largestOdd(string s){ for(int len=s.size();len>=1;len--){ string sub=s.substr(0,len); if((sub[len-1]-'0')%2==1) return sub; } return ""; }`,
    java: `String largestOdd(String s){ for(int len=s.length();len>=1;len--){ String sub=s.substring(0,len); if((sub.charAt(len-1)-'0')%2==1) return sub; } return ""; }` },
  optimal: { js: `function largestOdd(s){ for(let i=s.length-1;i>=0;i--){ if((s.charCodeAt(i)-48)%2===1) return s.substring(0,i+1); } return ''; }`,
    cpp: `string largestOdd(string s){ for(int i=(int)s.size()-1;i>=0;i--){ if((s[i]-'0')%2==1) return s.substr(0,i+1); } return ""; }`,
    java: `String largestOdd(String s){ for(int i=s.length()-1;i>=0;i--){ if((s.charAt(i)-'0')%2==1) return s.substring(0,i+1); } return ""; }` } },

{ id: 'str-longest-common-prefix', sheet: 'A2Z 5.1', title: 'Longest common prefix', entry: 'longestCommonPrefix',
  tests: [['["flower","flow","flight"]'], ['["dog","racecar","car"]'], ['["a"]'], ['["ab","ab"]']], expected: ['"fl"', '""', '"a"', '"ab"'],
  brute: { js: `function longestCommonPrefix(s){ let p=s[0]; for(let i=1;i<s.length;i++){ let k=0; while(k<p.length&&k<s[i].length&&p[k]===s[i][k]) k++; p=p.substring(0,k); } return p; }`,
    cpp: `string longestCommonPrefix(vector<string>& s){ string p=s[0]; for(int i=1;i<s.size();i++){ int k=0; while(k<p.size()&&k<s[i].size()&&p[k]==s[i][k]) k++; p=p.substr(0,k); } return p; }`,
    java: `String longestCommonPrefix(String[] s){ String p=s[0]; for(int i=1;i<s.length;i++){ int k=0; while(k<p.length()&&k<s[i].length()&&p.charAt(k)==s[i].charAt(k)) k++; p=p.substring(0,k); } return p; }` },
  optimal: { js: `function longestCommonPrefix(s){ const a=[...s].sort(); const f=a[0], l=a[a.length-1]; let k=0; while(k<f.length&&k<l.length&&f[k]===l[k]) k++; return f.substring(0,k); }`,
    cpp: `string longestCommonPrefix(vector<string>& s){ vector<string> a=s; sort(a.begin(),a.end()); string f=a[0], l=a.back(); int k=0; while(k<f.size()&&k<l.size()&&f[k]==l[k]) k++; return f.substr(0,k); }`,
    java: `String longestCommonPrefix(String[] s){ String[] a=s.clone(); Arrays.sort(a); String f=a[0], l=a[a.length-1]; int k=0; while(k<f.length()&&k<l.length()&&f.charAt(k)==l.charAt(k)) k++; return f.substring(0,k); }` } },

{ id: 'str-isomorphic', sheet: 'A2Z 5.1', title: 'Isomorphic strings', entry: 'isIsomorphic',
  tests: [['"egg"', '"add"'], ['"foo"', '"bar"'], ['"paper"', '"title"'], ['"ab"', '"aa"']], expected: ['true', 'false', 'true', 'false'],
  brute: { js: `function isIsomorphic(s,t){ for(let i=0;i<s.length;i++){ for(let j=i+1;j<s.length;j++){ if((s[i]===s[j])!==(t[i]===t[j])) return false; } } return true; }`,
    cpp: `bool isIsomorphic(string s,string t){ for(int i=0;i<s.size();i++){ for(int j=i+1;j<s.size();j++){ if((s[i]==s[j])!=(t[i]==t[j])) return false; } } return true; }`,
    java: `boolean isIsomorphic(String s,String t){ for(int i=0;i<s.length();i++){ for(int j=i+1;j<s.length();j++){ if((s.charAt(i)==s.charAt(j))!=(t.charAt(i)==t.charAt(j))) return false; } } return true; }` },
  optimal: { js: `function isIsomorphic(s,t){ const a=new Map(), b=new Map(); for(let i=0;i<s.length;i++){ if(a.has(s[i])&&a.get(s[i])!==t[i]) return false; if(b.has(t[i])&&b.get(t[i])!==s[i]) return false; a.set(s[i],t[i]); b.set(t[i],s[i]); } return true; }`,
    cpp: `bool isIsomorphic(string s,string t){ unordered_map<char,char> a,b; for(int i=0;i<s.size();i++){ if(a.count(s[i])&&a[s[i]]!=t[i]) return false; if(b.count(t[i])&&b[t[i]]!=s[i]) return false; a[s[i]]=t[i]; b[t[i]]=s[i]; } return true; }`,
    java: `boolean isIsomorphic(String s,String t){ Map<Character,Character> a=new HashMap<>(), b=new HashMap<>(); for(int i=0;i<s.length();i++){ char x=s.charAt(i), y=t.charAt(i); if(a.containsKey(x)&&a.get(x)!=y) return false; if(b.containsKey(y)&&b.get(y)!=x) return false; a.put(x,y); b.put(y,x); } return true; }` } },

{ id: 'str-valid-anagram', sheet: 'A2Z 5.1', title: 'Valid anagram', entry: 'isAnagram',
  tests: [['"anagram"', '"nagaram"'], ['"rat"', '"car"'], ['"a"', '"ab"'], ['""', '""']], expected: ['true', 'false', 'false', 'true'],
  gen: 'n => ["ab".repeat(n), "ba".repeat(n)]', sizes: [8, 16, 32, 64, 128, 256, 512], complexity: { optimal: 'O(n)' },
  brute: { js: `function isAnagram(s,t){ return [...s].sort().join('')===[...t].sort().join(''); }`,
    cpp: `bool isAnagram(string s,string t){ sort(s.begin(),s.end()); sort(t.begin(),t.end()); return s==t; }`,
    java: `boolean isAnagram(String s,String t){ char[] a=s.toCharArray(), b=t.toCharArray(); Arrays.sort(a); Arrays.sort(b); return Arrays.equals(a,b); }` },
  optimal: { js: `function isAnagram(s,t){ if(s.length!==t.length) return false; const c=new Array(26).fill(0); for(let i=0;i<s.length;i++){ c[s.charCodeAt(i)-97]++; c[t.charCodeAt(i)-97]--; } for(let i=0;i<26;i++){ if(c[i]!==0) return false; } return true; }`,
    cpp: `bool isAnagram(string s,string t){ if(s.size()!=t.size()) return false; vector<int> c(26,0); for(int i=0;i<s.size();i++){ c[s[i]-'a']++; c[t[i]-'a']--; } for(int i=0;i<26;i++){ if(c[i]!=0) return false; } return true; }`,
    java: `boolean isAnagram(String s,String t){ if(s.length()!=t.length()) return false; int[] c=new int[26]; for(int i=0;i<s.length();i++){ c[s.charAt(i)-'a']++; c[t.charAt(i)-'a']--; } for(int i=0;i<26;i++){ if(c[i]!=0) return false; } return true; }` } },

{ id: 'str-valid-parentheses', sheet: 'A2Z 9.1 / SDE', title: 'Valid parentheses', entry: 'isValid',
  tests: [['"()"'], ['"()[]{}"'], ['"(]"'], ['"([)]"'], ['"{[]}"'], ['""']], expected: ['true', 'true', 'false', 'false', 'true', 'true'],
  gen: 'n => ["(".repeat(n) + ")".repeat(n)]', sizes: [4, 8, 16, 32, 64, 128], complexity: { optimal: 'O(n)' },
  brute: { js: `function isValid(s){ let prev=''; while(prev!==s){ prev=s; s=s.replace('()','').replace('[]','').replace('{}',''); } return s.length===0; }`,
    cpp: `bool isValid(string s){ string prev=""; while(prev!=s){ prev=s; for(string p: {"()","[]","{}"}){ size_t pos=s.find(p); if(pos!=string::npos) s.erase(pos,2); } } return s.empty(); }`,
    java: `boolean isValid(String s){ String prev=""; while(!prev.equals(s)){ prev=s; s=s.replace("()","").replace("[]","").replace("{}",""); } return s.isEmpty(); }` },
  optimal: { js: `function isValid(s){ const st=[]; const pair={')':'(',']':'[','}':'{'}; for(let i=0;i<s.length;i++){ const c=s[i]; if(c==='('||c==='['||c==='{') st.push(c); else { if(st.length===0||st[st.length-1]!==pair[c]) return false; st.pop(); } } return st.length===0; }`,
    cpp: `bool isValid(string s){ stack<char> st; for(int i=0;i<s.size();i++){ char c=s[i]; if(c=='('||c=='['||c=='{') st.push(c); else { if(st.empty()) return false; char t=st.top(); if((c==')'&&t!='(')||(c==']'&&t!='[')||(c=='}'&&t!='{')) return false; st.pop(); } } return st.empty(); }`,
    java: `boolean isValid(String s){ Deque<Character> st=new ArrayDeque<>(); for(int i=0;i<s.length();i++){ char c=s.charAt(i); if(c=='('||c=='['||c=='{') st.push(c); else { if(st.isEmpty()) return false; char t=st.pop(); if((c==')'&&t!='(')||(c==']'&&t!='[')||(c=='}'&&t!='{')) return false; } } return st.isEmpty(); }` } },

{ id: 'str-longest-palindrome', sheet: 'A2Z 5.2 / SDE D?', title: 'Longest palindromic substring', entry: 'longestPalindrome',
  tests: [['"cbbd"'], ['"a"'], ['"forgeeksskeegfor"'], ['"abcd"']], expected: ['"bb"', '"a"', '"geeksskeeg"', '"a"'],
  gen: 'n => ["a".repeat(n)]', sizes: [8, 16, 32, 64, 128], complexity: { brute: 'O(n³)', optimal: 'O(n²)' },
  brute: { js: `function isPal(s,i,j){ while(i<j){ if(s[i]!==s[j]) return false; i++; j--; } return true; }
function longestPalindrome(s){ let best=''; for(let i=0;i<s.length;i++){ for(let j=i;j<s.length;j++){ if(isPal(s,i,j)&&j-i+1>best.length) best=s.substring(i,j+1); } } return best; }`,
    cpp: `bool isPal(string& s,int i,int j){ while(i<j){ if(s[i]!=s[j]) return false; i++; j--; } return true; }
string longestPalindrome(string s){ string best=""; for(int i=0;i<s.size();i++){ for(int j=i;j<s.size();j++){ if(isPal(s,i,j)&&j-i+1>(int)best.size()) best=s.substr(i,j-i+1); } } return best; }`,
    java: `boolean isPal(String s,int i,int j){ while(i<j){ if(s.charAt(i)!=s.charAt(j)) return false; i++; j--; } return true; }
String longestPalindrome(String s){ String best=""; for(int i=0;i<s.length();i++){ for(int j=i;j<s.length();j++){ if(isPal(s,i,j)&&j-i+1>best.length()) best=s.substring(i,j+1); } } return best; }` },
  optimal: { js: `function expand(s,l,r){ while(l>=0&&r<s.length&&s[l]===s[r]){ l--; r++; } return r-l-1; }
function longestPalindrome(s){ let start=0,len=0; for(let i=0;i<s.length;i++){ const a=expand(s,i,i), b=expand(s,i,i+1); const m=Math.max(a,b); if(m>len){ len=m; start=i-Math.floor((m-1)/2); } } return s.substring(start,start+len); }`,
    cpp: `int expand(string& s,int l,int r){ while(l>=0&&r<s.size()&&s[l]==s[r]){ l--; r++; } return r-l-1; }
string longestPalindrome(string s){ int start=0,len=0; for(int i=0;i<s.size();i++){ int a=expand(s,i,i), b=expand(s,i,i+1); int m=max(a,b); if(m>len){ len=m; start=i-(m-1)/2; } } return s.substr(start,len); }`,
    java: `int expand(String s,int l,int r){ while(l>=0&&r<s.length()&&s.charAt(l)==s.charAt(r)){ l--; r++; } return r-l-1; }
String longestPalindrome(String s){ int start=0,len=0; for(int i=0;i<s.length();i++){ int a=expand(s,i,i), b=expand(s,i,i+1); int m=Math.max(a,b); if(m>len){ len=m; start=i-(m-1)/2; } } return s.substring(start,start+len); }` } },

{ id: 'str-roman-to-int', sheet: 'A2Z 5.1', title: 'Roman to integer', entry: 'romanToInt',
  tests: [['"III"'], ['"LVIII"'], ['"MCMXCIV"'], ['"IV"']], expected: ['3', '58', '1994', '4'],
  brute: { js: `function val(c){ if(c==='I') return 1; if(c==='V') return 5; if(c==='X') return 10; if(c==='L') return 50; if(c==='C') return 100; if(c==='D') return 500; return 1000; }
function romanToInt(s){ let t=0; for(let i=0;i<s.length;i++){ if(i+1<s.length&&val(s[i])<val(s[i+1])) t-=val(s[i]); else t+=val(s[i]); } return t; }`,
    cpp: `int val(char c){ if(c=='I') return 1; if(c=='V') return 5; if(c=='X') return 10; if(c=='L') return 50; if(c=='C') return 100; if(c=='D') return 500; return 1000; }
int romanToInt(string s){ int t=0; for(int i=0;i<s.size();i++){ if(i+1<s.size()&&val(s[i])<val(s[i+1])) t-=val(s[i]); else t+=val(s[i]); } return t; }`,
    java: `int val(char c){ if(c=='I') return 1; if(c=='V') return 5; if(c=='X') return 10; if(c=='L') return 50; if(c=='C') return 100; if(c=='D') return 500; return 1000; }
int romanToInt(String s){ int t=0; for(int i=0;i<s.length();i++){ if(i+1<s.length()&&val(s.charAt(i))<val(s.charAt(i+1))) t-=val(s.charAt(i)); else t+=val(s.charAt(i)); } return t; }` },
  optimal: { js: `function romanToInt(s){ const m={I:1,V:5,X:10,L:50,C:100,D:500,M:1000}; let t=0; for(let i=s.length-1;i>=0;i--){ const v=m[s[i]]; if(i<s.length-1&&v<m[s[i+1]]) t-=v; else t+=v; } return t; }`,
    cpp: `int romanToInt(string s){ unordered_map<char,int> m={{'I',1},{'V',5},{'X',10},{'L',50},{'C',100},{'D',500},{'M',1000}}; int t=0; for(int i=(int)s.size()-1;i>=0;i--){ int v=m[s[i]]; if(i<(int)s.size()-1&&v<m[s[i+1]]) t-=v; else t+=v; } return t; }`,
    java: `int romanToInt(String s){ Map<Character,Integer> m=new HashMap<>(); m.put('I',1); m.put('V',5); m.put('X',10); m.put('L',50); m.put('C',100); m.put('D',500); m.put('M',1000); int t=0; for(int i=s.length()-1;i>=0;i--){ int v=m.get(s.charAt(i)); if(i<s.length()-1&&v<m.get(s.charAt(i+1))) t-=v; else t+=v; } return t; }` } },
];
