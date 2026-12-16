// exec.js — compile (clang++ / javac) and run instrumented or plain builds, return results in the same shape as the JS runtime.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { buildCpp, listCpp } = require('./instrument-cpp.js');
const { buildJava, listJava } = require('./instrument-java.js');

const NATIVE = path.join(__dirname, '../native');
const PYTRACE = path.join(NATIVE, 'pytrace.py');
// Hosted mode (DSA_PUBLIC=1): the service runs strangers' code, so children get a scrubbed environment and hard resource limits.
const PUBLIC = process.env.DSA_PUBLIC === '1';
const CACHE = process.env.DSA_CACHE || path.join(os.homedir(), '.dsa-helper', 'cache');
// Optimisation level for compiled C++. The hosted runner has very little CPU, and -O0 compiles several times faster.
const OPT = process.env.DSA_OPT || (PUBLIC ? '-O0' : '-O2');
const CHILD_ENV = PUBLIC ? { PATH: process.env.PATH, HOME: os.tmpdir(), LANG: 'C.UTF-8', TMPDIR: os.tmpdir() } : process.env;
fs.mkdirSync(CACHE, { recursive: true });

const sh = (cmd, args, opts = {}) => new Promise(resolve => {
  const p = spawn(cmd, args, { cwd: opts.cwd, stdio: ['pipe', 'pipe', 'pipe'], env: CHILD_ENV });
  let out = '', err = '', killed = false;
  const timer = opts.timeout ? setTimeout(() => { killed = true; p.kill('SIGKILL'); }, opts.timeout) : null;
  p.stdout.on('data', d => { if (out.length < 200000) out += d; });
  p.stderr.on('data', d => { if (err.length < 200000) err += d; });
  p.on('error', e => { if (timer) clearTimeout(timer); resolve({ code: -1, out, err: err + String(e.message), killed }); });
  p.on('close', (code, signal) => { if (timer) clearTimeout(timer); resolve({ code, signal, out, err, killed }); });
  p.stdin.on('error', () => {});
  p.stdin.end(opts.stdin || '');
});

const hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
// Build cache keys include the runtime files: after upgrading dsa.h / Trace.java, old binaries must not be reused.
const RUNTIME_VERSION = hash(['dsa.h', 'Trace.java', 'shim/bits/stdc++.h'].map(f => fs.readFileSync(path.join(NATIVE, f), 'utf8')).join('\n') +
  fs.readFileSync(path.join(__dirname, 'instrument-cpp.js'), 'utf8') + fs.readFileSync(path.join(__dirname, 'instrument-java.js'), 'utf8'));

// ---- toolchain info
let toolInfo = null;
async function tools() {
  if (toolInfo) return toolInfo;
  const [cpp, javac, java, py] = await Promise.all([sh('clang++', ['--version']), sh('javac', ['-version']), sh('java', ['-version']), sh('python3', ['--version'])]);
  const first = r => (r.code === 0 ? (r.out + r.err).split('\n')[0].trim() : null);
  toolInfo = { cpp: first(cpp), javac: first(javac), java: first(java), py: first(py) };
  toolInfo.javaOk = !!(toolInfo.javac && toolInfo.java);
  return toolInfo;
}

// compiler messages -> {message, line}
function cppError(stderr) {
  const m = stderr.match(/src\.cpp:(\d+):\d+: (?:fatal )?error: (.*)/);
  if (!m) return { message: 'C++ compile failed:\n' + stderr.split('\n').slice(0, 6).join('\n'), line: null };
  const line = +m[1];
  const detail = stderr.split('\n').filter(l => /error:|note:|static_assert|unsupported/.test(l)).slice(0, 3).join('\n');
  if (line >= 1000000) return { message: 'Could not build the test driver for this function: ' + (detail || m[2]) + '\n(supported parameter types: int, long long, double, bool, char, string, vector<...>, ListNode*, TreeNode*)', line: null };
  return { message: `Line ${line}: ${m[2]}`, line };
}
function javaError(stderr, file) {
  const m = stderr.match(/(\w+)\.java:(\d+): error: (.*)/);
  if (!m) return { message: 'Java compile failed:\n' + stderr.split('\n').slice(0, 6).join('\n'), line: null };
  if (m[1] === 'DsaMain') return { message: 'Could not build the test driver for this method: ' + m[3] + '\n(supported parameter types: int, long, double, boolean, char, String, arrays, List, Set, ListNode, TreeNode)', line: null };
  return { message: `Line ${m[2]}: ${m[3]}`, line: +m[2] };
}

// ---- precompiled header: the std headers + dsa.h take ~3s to parse, so do it once
let pchPromise = null;
function ensurePch() {
  if (pchPromise) return pchPromise;
  pchPromise = (async () => {
    const src = fs.readFileSync(path.join(NATIVE, 'dsa.h'), 'utf8') + fs.readFileSync(path.join(NATIVE, 'shim/bits/stdc++.h'), 'utf8');
    const dir = path.join(CACHE, 'pch-' + hash(src + OPT + 'nsr'));
    if (!fs.existsSync(path.join(dir, 'dsa.h.pch'))) {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(path.join(dir, 'shim/bits'), { recursive: true });
      fs.copyFileSync(path.join(NATIVE, 'dsa.h'), path.join(dir, 'dsa.h'));
      fs.copyFileSync(path.join(NATIVE, 'shim/bits/stdc++.h'), path.join(dir, 'shim/bits/stdc++.h'));
      const r = await sh('clang++', ['-std=c++17', OPT, '-fno-strict-return', '-w', '-I', dir, '-I', path.join(dir, 'shim'), '-x', 'c++-header', path.join(dir, 'dsa.h'), '-o', path.join(dir, 'dsa.h.pch')], { cwd: dir, timeout: 180000 });
      if (r.code !== 0) return { dir, ok: false };
    }
    return { dir, ok: true };
  })();
  return pchPromise;
}

// ---- prepare (compile) with on-disk cache
async function prepare(lang, code, entry, instrument) {
  if (lang === 'cpp') {
    const built = await buildCpp(code, entry, instrument);
    const dir = path.join(CACHE, 'cpp-' + hash(RUNTIME_VERSION + OPT + 'nsr' + built.source));
    const bin = path.join(dir, 'prog');
    if (fs.existsSync(bin)) { try { fs.utimesSync(dir, new Date(), new Date()); } catch (e) { /* ignore */ } }
    if (!fs.existsSync(bin)) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'src.cpp'), built.source);
      const pch = await ensurePch();
      const inc = pch.ok ? pch.dir : NATIVE;
      const flags = ['-std=c++17', OPT, '-fno-strict-return', '-w', '-I', inc, '-I', path.join(inc, 'shim')].concat(pch.ok ? ['-include', path.join(inc, 'dsa.h')] : []);
      const r = await sh('clang++', flags.concat(['-o', bin, path.join(dir, 'src.cpp')]), { cwd: dir, timeout: 120000 });
      if (r.code !== 0) { fs.rmSync(dir, { recursive: true, force: true }); throw Object.assign(new Error(cppError(r.err).message), { compile: true, line: cppError(r.err).line }); }
    }
    return { lang, bin, dir, built };
  }
  if (lang === 'java') {
    const built = await buildJava(code, entry, instrument);
    const dir = path.join(CACHE, 'java-' + hash(RUNTIME_VERSION + built.user + built.driver + built.userFile));
    const done = path.join(dir, 'classes', 'DsaMain.class');
    if (fs.existsSync(done)) { try { fs.utimesSync(dir, new Date(), new Date()); } catch (e) { /* ignore */ } }
    if (!fs.existsSync(done)) {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(path.join(dir, 'classes'), { recursive: true });
      fs.copyFileSync(path.join(NATIVE, 'Trace.java'), path.join(dir, 'Trace.java'));
      fs.writeFileSync(path.join(dir, 'DsaMain.java'), built.driver);
      fs.writeFileSync(path.join(dir, built.userFile), built.user);
      const r = await sh('javac', ['-proc:none', '-nowarn', '-d', 'classes', 'Trace.java', 'DsaMain.java', built.userFile], { cwd: dir, timeout: 120000 });
      if (r.code !== 0) { const e = javaError(r.err, built.userFile); fs.rmSync(dir, { recursive: true, force: true }); throw Object.assign(new Error(e.message), { compile: true, line: e.line }); }
    }
    return { lang, dir, built };
  }
  if (lang === 'py') {
    const dir = path.join(CACHE, 'py-' + hash(code));
    const file = path.join(dir, 'src.py');
    if (!fs.existsSync(file)) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, code); } else { try { fs.utimesSync(dir, new Date(), new Date()); } catch (e) { /* ignore */ } }
    return { lang, dir, file };
  }
  throw new Error('Unsupported language: ' + lang);
}

// ---- run
// one `ulimit` per resource (dash accepts a single option per call); failures are ignored so an unsupported limit never blocks a run
const ul = (flag, v) => `ulimit ${flag} ${v} 2>/dev/null; `;
const LIMITS_CPP = ul('-v', 1200000) + ul('-t', 25) + ul('-u', 256) + ul('-f', 50000);
const LIMITS_JAVA = ul('-t', 40) + ul('-u', 256) + ul('-f', 50000);
const LIMITS_PY = ul('-v', 1800000) + ul('-t', 40) + ul('-u', 256) + ul('-f', 50000);
let seq = 0;
async function runPrepared(prep, o) {
  const out = path.join(os.tmpdir(), `dsa-out-${process.pid}-${++seq}.json`);
  const control = `${o.mode === 'trace' ? 1 : 0} ${o.maxTrace || 3000} ${o.maxOps || 3000000} ${o.timeLimit || 8000} ${o.time ? 1 : 0}\n${o.argsJson}\n`;
  const t0 = Date.now();
  let r;
  if (prep.lang === 'py') {
    const ctl = JSON.stringify({ mode: o.mode === 'trace' ? 'trace' : 'count', maxTrace: o.maxTrace || 3000, maxOps: o.maxOps || 3000000, timeLimit: o.timeLimit || 8000, time: !!o.time, entry: o.entry, args: JSON.parse(o.argsJson || '[]') }) + '\n';
    r = await sh('/bin/sh', ['-c', (PUBLIC ? LIMITS_PY : '') + 'exec python3 -u "$@"', 'py', PYTRACE, 'run', prep.file, out], { stdin: ctl, timeout: (o.timeLimit || 8000) + 14000 });
  }
  else if (prep.lang === 'cpp') r = await sh('/bin/sh', ['-c', (PUBLIC ? LIMITS_CPP : '') + 'ulimit -s 60000 2>/dev/null; exec "$0" "$1"', prep.bin, out], { stdin: control, timeout: (o.timeLimit || 8000) + 12000 });
  else r = await sh('/bin/sh', ['-c', (PUBLIC ? LIMITS_JAVA : '') + 'exec java "$@"', 'java', '-Xss256m'].concat(PUBLIC ? ['-Xmx300m'] : []).concat(['-XX:+UseSerialGC', '-XX:TieredStopAtLevel=4', '-cp', path.join(prep.dir, 'classes'), 'DsaMain', out]), { stdin: control, timeout: (o.timeLimit || 8000) + 14000 });
  const ms = Date.now() - t0;
  let data = null;
  try { data = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (e) { /* crashed */ }
  try { fs.unlinkSync(out); } catch (e) { /* ignore */ }
  const logs = r.out ? r.out.split('\n').filter(Boolean).slice(0, 200) : [];
  if (!data) {
    let msg;
    if (r.killed) msg = 'Timed out — the program probably loops forever.';
    else if (r.signal) msg = `Program crashed (${r.signal}) — likely out-of-bounds access, a null pointer, or runaway recursion.`;
    else msg = 'Program exited with code ' + r.code + (r.err ? ': ' + r.err.split('\n').slice(0, 3).join(' ') : '');
    return { error: { name: 'Crash', limit: false, message: msg }, result: null, argsAfter: null, steps: [], logs, ms, rawMs: null, truncated: false,
      stats: { steps: 0, iters: 0, calls: 0, maxDepth: 0, reads: 0, writes: 0, mapOps: 0, peakAux: 0, hits: {}, noRW: true } };
  }
  const byId = new Map(); for (const f of data.frames || []) byId.set(f.id, f);
  for (const s of data.steps) s.stack = (s.stack || []).map(id => byId.get(id)).filter(Boolean);
  delete data.frames;
  data.logs = logs; data.ms = ms;
  data.truncated = data.stats.steps > data.steps.length && o.mode === 'trace';
  return data;
}

async function run(o) {
  const inst = await prepare(o.lang, o.code, o.entry, true);
  const res = await runPrepared(inst, { mode: o.mode || 'trace', maxTrace: o.maxTrace, maxOps: o.maxOps, argsJson: JSON.stringify(o.args), timeLimit: o.timeLimit, entry: o.entry });
  if (o.timeRaw && !res.error && !PUBLIC && o.entry !== 'main') {   // hosted: skip the second (uninstrumented) compile, it doubles the wait
    try {
      const raw = await prepare(o.lang, o.code, o.entry, false);
      const rr = await runPrepared(raw, { mode: 'count', argsJson: JSON.stringify(o.args), time: true, timeLimit: 8000, entry: o.entry });
      res.rawMs = rr.rawMs;
    } catch (e) { res.rawMs = null; }
  }
  return res;
}

async function probe(o) {
  const inst = await prepare(o.lang, o.code, o.entry, true);
  const raw = await prepare(o.lang, o.code, o.entry, false);
  const points = []; let stopped = null; const t0 = Date.now();
  for (const run of o.runs) {
    if (Date.now() - t0 > (o.budgetMs || 60000)) { stopped = 'Time budget used up before n=' + run.n; break; }
    const argsJson = JSON.stringify(run.args);
    const r = await runPrepared(inst, { mode: 'count', maxOps: o.maxOps || 3000000, argsJson, timeLimit: 6000, entry: o.entry });
    if (r.error) { stopped = (r.error.limit ? 'Too slow at n=' + run.n + ' — ' : 'Error at n=' + run.n + ': ') + r.error.message; break; }
    const rr = await runPrepared(raw, { mode: 'count', argsJson, time: true, timeLimit: 6000, entry: o.entry });
    points.push({ n: run.n, ops: r.stats.steps, iters: r.stats.iters, calls: r.stats.calls, reads: 0, writes: 0, mapOps: 0, mem: r.stats.peakAux,
      depth: r.stats.maxDepth, ms: rr.rawMs, out: run.n <= 64 ? JSON.stringify(r.result) : null });
  }
  return { points, stopped };
}

// Python: the standard library's ast module does the parsing, in a child process
async function listPy(code) {
  const r = await sh('python3', [PYTRACE, 'analyze'], { stdin: code, timeout: 15000 });
  let a; try { a = JSON.parse(r.out); } catch (e) { return { functions: [], indexMap: {}, error: 'Python 3 is not available on this machine.' + (r.err ? ' ' + r.err.split('\n')[0] : '') }; }
  if (a.error) return { functions: [], indexMap: {}, hasError: true, error: a.error };
  const lib = /^(ListNode|TreeNode|Solution)$/;
  const designs = Object.values(a.classes).filter(c => !lib.test(c.name) && a.functions.some(f => f.cls === c.name && f.access === 'public'))
    .map(c => ({ name: c.name, cls: c.name, params: [], design: true, ret: '', line: 0 }));
  const hasMainFn = a.functions.some(f => f.name === 'main' && !f.cls);
  const readsInput = /\binput\s*\(|sys\.stdin|raw_input/.test(code);
  const programs = hasMainFn || !readsInput ? [] : [{ name: 'main', cls: null, params: [], program: true, ret: '', line: 0 }];
  const fns = a.functions.map(f => (f.name === 'main' && !f.cls ? Object.assign(f, { program: true }) : f));
  return { functions: fns.concat(designs, programs), indexMap: a.indexMap, hasError: false };
}

async function analyze(lang, code) {
  try {
    if (lang === 'cpp') return await listCpp(code);
    if (lang === 'java') return await listJava(code);
    if (lang === 'py') return await listPy(code);
  } catch (e) { return { functions: [], indexMap: {}, error: e.message }; }
  return { functions: [], indexMap: {}, error: 'Unsupported language' };
}

// Keep the build cache bounded: drop entries not used for 14 days, then oldest-first beyond 300 MB.
function dirSize(d) { let n = 0; try { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const st = fs.statSync(p); n += st.isDirectory() ? dirSize(p) : st.size; } } catch (e) { /* ignore */ } return n; }
function pruneCache(maxBytes = 300 * 1024 * 1024, maxAgeMs = 14 * 24 * 3600 * 1000) {
  let removed = 0;
  try {
    const entries = fs.readdirSync(CACHE).map(n => { const p = path.join(CACHE, n); const st = fs.statSync(p); return { p, n, t: st.mtimeMs, size: dirSize(p) }; })
      .sort((a, b) => b.t - a.t);
    let total = 0;
    for (const e of entries) {
      total += e.size;
      const keepPch = e.n.startsWith('pch-') && e === entries.find(x => x.n.startsWith('pch-'));
      if (!keepPch && (total > maxBytes || Date.now() - e.t > maxAgeMs)) { fs.rmSync(e.p, { recursive: true, force: true }); removed++; }
    }
  } catch (e) { /* cache is best-effort */ }
  return removed;
}

module.exports = { PUBLIC, CACHE, run, probe, analyze, tools, prepare, runPrepared, pruneCache };
