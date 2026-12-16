// Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const Module = require('module');

const orig = Module._resolveFilename;
Module._resolveFilename = function (r, ...a) {
  if (r === 'acorn') r = path.join(__dirname, './ref-js/acorn.js');
  return orig.call(this, r, ...a);
};
const { instrument } = require('./ref-js/instrument.js');
const rt = require('./ref-js/runtime.js')();

const run = (src, entry, args, extra = {}) => {
  const ins = instrument(src);
  return { ins, r: rt.execute({ code: ins.code, raw: src, entry, argsText: args, mode: 'trace', ...extra }) };
};

const TWO_SUM_BRUTE = `function twoSum(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) return [i, j];
    }
  }
  return [];
}`;
const TWO_SUM_HASH = `function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}`;

test('instrumented code keeps line numbers and behaviour', () => {
  const { ins, r } = run(TWO_SUM_BRUTE, 'twoSum', ['[3,2,4]', '6']);
  assert.strictEqual(ins.code.split('\n').length, TWO_SUM_BRUTE.split('\n').length);
  assert.strictEqual(r.error, null);
  assert.deepStrictEqual(r.result, { t: 'a', n: 2, v: [1, 2] });
  assert.ok(r.steps.length > 5);
  assert.ok(r.steps.every(s => s.line >= 1 && s.line <= 8));
});

test('index map finds pointer variables', () => {
  const { ins } = run(TWO_SUM_BRUTE, 'twoSum', ['[1]', '1']);
  assert.deepStrictEqual(ins.meta.indexMap.nums[0].sort(), ['i', 'j']);
});

test('brace-less bodies, else-if, switch, do-while, closures all instrument', () => {
  const src = `function f(n){
  let s = 0;
  for (let i = 0; i < n; i++) if (i % 2) s += i; else s -= 1;
  let k = 0;
  do k++; while (k < 3);
  switch (k) { case 3: s += 100; break; default: s = 0; }
  const g = x => x * 2;
  const h = function (y) { return y + 1; };
  if (s > 1000) s = 0; else if (s > 50) s += g(1); else s += h(1);
  return s;
}`;
  const { r } = run(src, 'f', ['5']);
  assert.strictEqual(r.error, null, r.error && r.error.message);
  // i odd: 1+3 = 4, even (0,2,4): -3 => 1, +100 => 101, >50 => +2 => 103
  assert.strictEqual(r.result, 103);
});

test('recursion records calls, depth, return values', () => {
  const src = `function fib(n){ if (n < 2) return n; return fib(n-1) + fib(n-2); }`;
  const { r } = run(src, 'fib', ['6']);
  assert.strictEqual(r.result, 8);
  assert.strictEqual(r.stats.calls, 25);
  assert.strictEqual(r.stats.maxDepth, 6);
  const calls = r.steps.filter(s => s.k === 'c').length, rets = r.steps.filter(s => s.k === 'r').length;
  assert.strictEqual(calls, 25); assert.strictEqual(rets, 25);
  const last = r.steps[r.steps.length - 1];
  assert.strictEqual(last.k, 'r'); assert.strictEqual(last.ret, 8);
});

test('brute force costs more steps than hash map, both correct', () => {
  const nums = '[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20]', target = '39';
  const a = run(TWO_SUM_BRUTE, 'twoSum', [nums, target]).r;
  const b = run(TWO_SUM_HASH, 'twoSum', [nums, target]).r;
  assert.deepStrictEqual(a.result, b.result);
  assert.ok(a.stats.steps > b.stats.steps * 3, `${a.stats.steps} vs ${b.stats.steps}`);
  assert.ok(b.stats.mapOps > 0);
  assert.ok(a.stats.reads > 0);
});

test('memory estimate: hash map uses extra space, brute force does not', () => {
  const gen = 'n => [Array.from({length:n},(_,i)=>i*2), -1]';
  const sizes = [16, 64, 256];
  const a = rt.probe({ code: instrument(TWO_SUM_BRUTE).code, raw: TWO_SUM_BRUTE, entry: 'twoSum', gen, sizes }, null);
  const b = rt.probe({ code: instrument(TWO_SUM_HASH).code, raw: TWO_SUM_HASH, entry: 'twoSum', gen, sizes }, null);
  assert.strictEqual(a.stopped, null); assert.strictEqual(b.stopped, null);
  assert.ok(a.points[2].mem < 10, 'brute mem ' + a.points[2].mem);
  assert.ok(b.points[2].mem > 256, 'hash mem ' + b.points[2].mem);
  // brute ops ~ n^2, hash ~ n
  const ra = a.points[2].ops / a.points[1].ops, rb = b.points[2].ops / b.points[1].ops;
  assert.ok(ra > 12 && ra < 20, 'brute growth x' + ra);
  assert.ok(rb > 3 && rb < 5, 'hash growth x' + rb);
});

test('infinite loop is stopped by op limit', () => {
  const { r } = run('function f(){ while(true){ } }', 'f', [], { maxOps: 20000 });
  assert.ok(r.error && r.error.limit);
});

test('infinite recursion reports stack overflow, runtime errors surface', () => {
  assert.match(run('function f(n){ return f(n+1); }', 'f', ['1'], { maxTrace: 0, maxOps: 1e7 }).r.error.message, /call stack|Stopped/i);
  assert.match(run('function f(){ return x.y; }', 'f', []).r.error.message, /x is not defined/);
  assert.match(run('function g(){}', 'nope', []).r.error.message, /not found/);
});

test('console.log is captured, syntax error throws from instrument', () => {
  const { r } = run('function f(){ console.log("hi", [1,2]); return 1; }', 'f', []);
  assert.deepStrictEqual(r.logs, ['hi [1,2]']);
  assert.throws(() => instrument('function ( {'));
});

test('2D dp snapshot and trace cap', () => {
  const src = `function g(n){ const dp=[]; for(let i=0;i<n;i++){ dp.push([]); for(let j=0;j<n;j++){ dp[i][j]=i*j; } } return dp[n-1][n-1]; }`;
  const { r, ins } = run(src, 'g', ['30'], { maxTrace: 100 });
  assert.strictEqual(r.result, 841);
  assert.strictEqual(r.steps.length, 100);
  assert.ok(r.truncated);
  assert.deepStrictEqual(ins.meta.indexMap.dp, [['i', 'n'], ['j', 'n']].map((_, k) => k === 0 ? ['i', 'n'] : ['j', 'n']));
});

test('input array mutation + proxies count writes', () => {
  const src = `function bubble(a){ for(let i=0;i<a.length;i++) for(let j=0;j<a.length-1-i;j++) if(a[j]>a[j+1]){ const t=a[j]; a[j]=a[j+1]; a[j+1]=t; } return a; }`;
  const { r } = run(src, 'bubble', ['[5,1,4,2,8]']);
  assert.deepStrictEqual(r.result.v, [1, 2, 4, 5, 8]);
  assert.ok(r.stats.writes >= 6 && r.stats.reads > 10);
});
