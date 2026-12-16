// Whole programs that read the keyboard: the Input box text is their stdin, what they print is the result.
const test = require('node:test');
const assert = require('node:assert');
const { runLang } = require('./harness.js');
const EX = require('../js/examples.js');

const norm = s => String(s).trim().split(/\s+/).join(' ');
const ex = EX.find(e => e.program);

for (const lang of ['cpp', 'java']) {
  test(`program / example / ${lang}`, { timeout: 120000 }, async () => {
    const r = await runLang(lang, ex.a[lang], 'main', [JSON.stringify(ex.args)]);
    assert.strictEqual(r.error, null, r.error && r.error.message);
    assert.strictEqual(norm(r.value), norm(ex.expected));
    assert.ok(r.steps.length > 0);
  });
}

const CASES = [
  ['cpp', 'scanf / printf', '#include <stdio.h>\nint main(){ int n; scanf("%d",&n); int s=0; for(int i=0;i<n;i++){int x; scanf("%d",&x); s+=x;} printf("%d\\n", s); return 0; }', '3\n1 2 3\n', '6'],
  ['cpp', 'fast io, several test cases', '#include <bits/stdc++.h>\nusing namespace std;\nint main(){ ios::sync_with_stdio(false); cin.tie(nullptr); int t; cin>>t; while(t--){ int n,k; cin>>n>>k; vector<int> a(n); for(auto&x:a) cin>>x; reverse(a.begin()+k, a.end()); for(int x:a) cout<<x<<" "; cout<<"\\n"; } }', '2\n6 3\n1 2 3 4 5 6\n5 2\n10 9 8 7 6\n', '1 2 3 6 5 4 10 9 6 7 8'],
  ['cpp', 'getline', '#include <iostream>\n#include <string>\nusing namespace std;\nint main(){ string s; getline(cin,s); int c=0; for(char ch:s) if(ch==\'a\') c++; cout<<c; }', 'banana split\n', '3'],
  ['java', 'BufferedReader', 'import java.io.*; import java.util.*;\npublic class Main { public static void main(String[] args) throws IOException { BufferedReader br=new BufferedReader(new InputStreamReader(System.in)); int t=Integer.parseInt(br.readLine().trim()); StringBuilder sb=new StringBuilder(); while(t-->0){ StringTokenizer st=new StringTokenizer(br.readLine()); int a=Integer.parseInt(st.nextToken()), b=Integer.parseInt(st.nextToken()); sb.append(a+b).append("\\n"); } System.out.print(sb); } }', '2\n1 2\n10 20\n', '3 30']
];
for (const [lang, name, code, input, want] of CASES) {
  test(`program / ${name} / ${lang}`, { timeout: 120000 }, async () => {
    const r = await runLang(lang, code, 'main', [JSON.stringify(input)]);
    assert.strictEqual(r.error, null, r.error && r.error.message);
    assert.strictEqual(norm(r.value), want);
  });
}
