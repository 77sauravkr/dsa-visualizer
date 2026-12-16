/* runtime.js — executes instrumented code, records a trace, counts operations.
   dsaRuntimeFactory is stringified into a Web Worker (see runner.js), so it must stay self-contained. */
function dsaRuntimeFactory() {
  'use strict';

  class LimitError extends Error { constructor(m) { super(m); this.name = 'LimitError'; } }

  const MAX_ARR = 64, MAX_NEST = 24, MAX_STR = 160, MAX_KV = 24;
  let quiet = false;            // true while WE read user data (snapshots) so it is not counted
  let S = null;                 // stats of the current run
  let proxyCache = new WeakMap();
  let inputSet = new WeakSet(); // input arrays (and proxies): excluded from "extra memory"

  const isListNode = v => v !== null && typeof v === 'object' && 'val' in v && 'next' in v && !('left' in v);
  const isTreeNode = v => v !== null && typeof v === 'object' && 'val' in v && 'left' in v && 'right' in v;
  function ListNode(val, next) { this.val = val === undefined ? 0 : val; this.next = next === undefined ? null : next; }
  function TreeNode(val, left, right) { this.val = val === undefined ? 0 : val; this.left = left === undefined ? null : left; this.right = right === undefined ? null : right; }
  const list = arr => { let head = null; for (let i = arr.length - 1; i >= 0; i--) head = new ListNode(arr[i], head); return head; };
  const tree = arr => {
    if (!arr.length || arr[0] === null) return null;
    const root = new TreeNode(arr[0]), q = [root]; let i = 1;
    while (q.length && i < arr.length) {
      const n = q.shift();
      if (i < arr.length && arr[i] !== null) { n.left = new TreeNode(arr[i]); q.push(n.left); } i++;
      if (i < arr.length && arr[i] !== null) { n.right = new TreeNode(arr[i]); q.push(n.right); } i++;
    }
    return root;
  };
  const isIdx = k => typeof k === 'string' && k.length > 0 && k.charCodeAt(0) >= 48 && k.charCodeAt(0) <= 57;
  const handler = {
    get(t, k, r) {
      const v = Reflect.get(t, k, r);
      if (!quiet && isIdx(k)) S.reads++;
      return (v !== null && typeof v === 'object' && Array.isArray(v)) ? wrap(v) : v;
    },
    set(t, k, v) {
      if (!quiet && isIdx(k)) S.writes++;
      return Reflect.set(t, k, v);
    }
  };
  function wrap(a) {
    let p = proxyCache.get(a);
    if (!p) { p = new Proxy(a, handler); proxyCache.set(a, p); inputSet.add(a); inputSet.add(p); }
    return p;
  }

  class TMap extends Map {
    get(k) { if (!quiet) S.mapOps++; return super.get(k); }
    set(k, v) { if (!quiet) S.mapOps++; return super.set(k, v); }
    has(k) { if (!quiet) S.mapOps++; return super.has(k); }
    delete(k) { if (!quiet) S.mapOps++; return super.delete(k); }
  }
  class TSet extends Set {
    add(k) { if (!quiet) S.mapOps++; return super.add(k); }
    has(k) { if (!quiet) S.mapOps++; return super.has(k); }
    delete(k) { if (!quiet) S.mapOps++; return super.delete(k); }
  }

  // ---- serialization for the UI (plain, bounded, structured-clone friendly) ----
  function ser(v, depth) {
    if (v === null) return null;
    switch (typeof v) {
      case 'number': return Number.isFinite(v) ? v : { t: 'n', v: String(v) };
      case 'string': return v.length > MAX_STR ? v.slice(0, MAX_STR) + '…' : v;
      case 'boolean': return v;
      case 'undefined': return { t: 'u' };
      case 'bigint': return { t: 'n', v: v + 'n' };
      case 'symbol': return { t: 'x', v: String(v) };
      case 'function': return { t: 'x', v: 'ƒ' };
    }
    if (isListNode(v)) {
      const vals = []; let total = 0;
      for (let q = v; q && total < 100000; q = q.next) { total++; if (vals.length < 64) vals.push(ser(q.val, depth + 1)); }
      return { t: 'a', c: 'list', n: total, v: vals };
    }
    if (isTreeNode(v)) {
      const vals = [], queue = [v]; let total = 0;
      for (let qi = 0; qi < queue.length && vals.length < 63 && total < 100000; qi++) {
        const nd = queue[qi];
        if (!nd) { vals.push(null); continue; }
        total++; vals.push(ser(nd.val, depth + 1)); queue.push(nd.left || null, nd.right || null);
      }
      while (vals.length && vals[vals.length - 1] === null) vals.pop();
      return { t: 'a', c: 'tree', n: vals.length, v: vals };
    }
    if (depth > 3) return { t: 'x', v: '…' };
    if (Array.isArray(v)) {
      const n = v.length, nested = n > 0 && Array.isArray(v[0]);
      const lim = Math.min(n, nested ? MAX_NEST : (depth === 0 ? MAX_ARR : MAX_NEST));
      const out = new Array(lim);
      for (let i = 0; i < lim; i++) out[i] = ser(v[i], depth + 1);
      return { t: 'a', n, v: out };
    }
    if (v instanceof Map) {
      const out = [];
      for (const [k, x] of v) { if (out.length >= MAX_KV) break; out.push([ser(k, depth + 1), ser(x, depth + 1)]); }
      return { t: 'm', n: v.size, v: out };
    }
    if (v instanceof Set) {
      const out = [];
      for (const k of v) { if (out.length >= MAX_KV) break; out.push(ser(k, depth + 1)); }
      return { t: 's', n: v.size, v: out };
    }
    const keys = Object.keys(v);
    const c = v.constructor && v.constructor.name;
    return { t: 'o', c: c && c !== 'Object' ? c : undefined, n: keys.length,
      v: keys.slice(0, MAX_KV).map(k => [k, ser(v[k], depth + 1)]) };
  }
  const serQuiet = (v) => { quiet = true; try { return ser(v, 0); } finally { quiet = false; } };

  // ---- memory estimate: "cells" held by variables, excluding the input ----
  function cells(v, seen) {
    if (v === null || typeof v !== 'object') return typeof v === 'string' ? v.length : (typeof v === 'function' ? 0 : 1);
    if (inputSet.has(v) || seen.has(v)) return 0;
    seen.add(v);
    if (isListNode(v)) { let c = 0; for (let q = v; q && c < 200000; q = q.next) c += 2; return c; }
    if (isTreeNode(v)) { let c = 0; const st = [v]; while (st.length && c < 300000) { const n = st.pop(); if (!n) continue; c += 3; st.push(n.left, n.right); } return c; }
    let c = 0;
    if (Array.isArray(v)) {
      c = v.length;
      for (let i = 0; i < v.length; i++) { const e = v[i]; if (e !== null && typeof e === 'object') c += cells(e, seen); }
    } else if (v instanceof Map) {
      c = v.size * 2;
      for (const [k, x] of v) { if (k !== null && typeof k === 'object') c += cells(k, seen); if (x !== null && typeof x === 'object') c += cells(x, seen); }
    } else if (v instanceof Set) {
      c = v.size;
      for (const k of v) if (k !== null && typeof k === 'object') c += cells(k, seen);
    } else {
      const ks = Object.keys(v); c = ks.length * 2;
      for (const k of ks) { const x = v[k]; if (x !== null && typeof x === 'object') c += cells(x, seen); }
    }
    return c;
  }

  function evalArgs(texts) { return texts.map(t => new Function('list', 'tree', 'ListNode', 'TreeNode', 'return (' + t + ')')(list, tree, ListNode, TreeNode)); }

  function compile(code, entry, hooks, logs) {
    if (!/^[A-Za-z_$][\w$]*$/.test(entry)) throw new Error('Invalid function name: ' + entry);
    const con = {
      log: (...a) => { if (logs && logs.length < 200) logs.push(a.map(x => { try { return typeof x === 'string' ? x : JSON.stringify(x); } catch (e) { return String(x); } }).join(' ')); }
    };
    con.error = con.warn = con.info = con.debug = con.log;
    const noop = () => {};
    const h = hooks || { __s: noop, __it: noop, __enter: noop, __exit: noop, __ret: v => v };
    const body = code + '\n;return (typeof ' + entry + "==='function')?" + entry + ':undefined;';
    const f = new Function('__s', '__it', '__enter', '__exit', '__ret', 'Map', 'Set', 'console', 'ListNode', 'TreeNode', body);
    return f(h.__s, h.__it, h.__enter, h.__exit, h.__ret, hooks ? TMap : Map, hooks ? TSet : Set, con, ListNode, TreeNode);
  }

  function timeRaw(raw, entry, makeArgs) {
    let fn;
    try { fn = compile(raw, entry, null, null); } catch (e) { return null; }
    if (!fn) return null;
    let total = 0, reps = 0;
    try {
      while (reps < 3000 && total < 12) {
        const a = makeArgs();
        const t = performance.now();
        fn(...a);
        total += performance.now() - t;
        reps++;
        if (total > 600) break;
      }
    } catch (e) { return null; }
    return reps ? total / reps : null;
  }

  function execute(o) {
    const maxOps = o.maxOps || 3000000;
    const maxTrace = o.mode === 'trace' ? (o.maxTrace || 3000) : 0;
    const deadline = Date.now() + (o.timeLimit || 8000);
    S = { steps: 0, iters: 0, calls: 0, maxDepth: 0, reads: 0, writes: 0, mapOps: 0, peakAux: 0, hits: {} };
    proxyCache = new WeakMap(); inputSet = new WeakSet(); quiet = false;
    const steps = [], logs = [], stack = [];
    let curLine = 0, sampleEvery = 64, samples = 0, fid = 0, baseline = 0, error = null, result, argsAfter = null;
    const makeArgs = o.makeArgs || (() => evalArgs(o.argsText));
    const rec = () => steps.length < maxTrace;

    function liveVars(names, getters) {
      const out = {};
      quiet = true;
      try {
        for (let i = 0; i < names.length; i++) {
          try { const v = getters[i](); if (typeof v !== 'function') out[names[i]] = v; } catch (e) { /* TDZ */ }
        }
      } finally { quiet = false; }
      return out;
    }
    function serVars(live) {
      const out = {};
      quiet = true;
      try { for (const k in live) out[k] = ser(live[k], 0); } finally { quiet = false; }
      return out;
    }
    function sample(live) {
      quiet = true;
      let c = 0;
      try { const seen = new Set(); for (const k in live) c += cells(live[k], seen); } finally { quiet = false; }
      let frames = 0;
      for (const f of stack) frames += 1 + f.np;
      const aux = Math.max(0, c - baseline) + frames;
      if (aux > S.peakAux) S.peakAux = aux;
      if (++samples % 1000 === 0) sampleEvery *= 2;
    }
    const stackViews = () => stack.map(f => f.view);

    const hooks = {
      __s(line, names, getters) {
        S.steps++;
        curLine = line;
        S.hits[line] = (S.hits[line] || 0) + 1;
        if (S.steps > maxOps) throw new LimitError('Stopped after ' + maxOps.toLocaleString() + ' steps (infinite loop or input too large?)');
        if ((S.steps & 4095) === 0 && Date.now() > deadline) throw new LimitError('Time limit reached (infinite loop or input too large?)');
        const r = rec();
        if (r || S.steps <= 32 || S.steps % sampleEvery === 0) {
          const live = liveVars(names, getters);
          sample(live);
          if (r) {
            const vars = serVars(live);
            const top = stack[stack.length - 1];
            if (top) top.lastVars = vars;
            steps.push({ k: 'l', line, vars, stack: stackViews() });
          }
        }
      },
      __it() {
        // loops with empty bodies never reach __s, so guard here too
        S.iters++;
        if (S.iters + S.steps > maxOps * 2) throw new LimitError('Stopped after ' + maxOps.toLocaleString() + ' steps (infinite loop or input too large?)');
        if ((S.iters & 4095) === 0 && Date.now() > deadline) throw new LimitError('Time limit reached (infinite loop or input too large?)');
      },
      __enter(name, line, pnames, getters) {
        S.calls++;
        if (stack.length + 1 > S.maxDepth) S.maxDepth = stack.length + 1;
        if ((S.calls & 1023) === 0 && Date.now() > deadline) throw new LimitError('Time limit reached (deep or endless recursion?)');
        const f = { view: null, np: pnames.length, lastVars: null, ret: undefined, hasRet: false };
        let vars = null;
        if (rec()) {
          vars = serVars(liveVars(pnames, getters));
          f.view = { id: ++fid, name, line, args: vars };
          f.lastVars = vars;
        }
        stack.push(f);
        if (vars) steps.push({ k: 'c', line, vars, stack: stackViews() });
      },
      __ret(v) {
        const f = stack[stack.length - 1];
        if (f) { f.hasRet = true; f.ret = v; }
        return v;
      },
      __exit() {
        const f = stack[stack.length - 1];
        if (f && f.view && rec()) {
          steps.push({ k: 'r', line: curLine, vars: f.lastVars, stack: stackViews(),
            ret: f.hasRet ? serQuiet(f.ret) : { t: 'u' } });
        }
        stack.pop();
      }
    };

    const t0 = performance.now();
    try {
      const rawArgs = makeArgs();
      const args = o.track === false ? rawArgs : rawArgs.map(a => Array.isArray(a) ? wrap(a) : a);
      baseline = rawArgs.reduce((c, a) => c + (typeof a === 'string' ? a.length : 0), 0);
      const fn = compile(o.code, o.entry, hooks, logs);
      if (!fn) throw new Error('Function "' + o.entry + '" was not found in your code.');
      try {
        result = fn(...args);
      } catch (e) {
        error = { name: e && e.name || 'Error', message: String(e && e.message || e), limit: e instanceof LimitError };
        if (e instanceof RangeError && /call stack/i.test(error.message)) error.message = 'Maximum call stack size exceeded (missing base case?)';
      }
      if (!error) { argsAfter = rawArgs.map(serQuiet); result = serQuiet(result); }
    } catch (e) {
      error = { name: e && e.name || 'Error', message: String(e && e.message || e), limit: false };
    }
    const ms = performance.now() - t0;

    let rawMs = null;
    if (!error && o.timeRaw && o.raw) rawMs = timeRaw(o.raw, o.entry, makeArgs);

    return {
      error, result, argsAfter, steps, logs, ms, rawMs,
      stats: S, truncated: S.steps > steps.length && maxTrace > 0
    };
  }

  function probe(o, cb) {
    const genFn = new Function('list', 'tree', 'ListNode', 'TreeNode', 'return (' + o.gen + ')')(list, tree, ListNode, TreeNode);
    const points = [];
    let stopped = null;
    const t0 = Date.now();
    for (const n of o.sizes) {
      if (Date.now() - t0 > (o.timeLimit || 20000)) { stopped = 'Time budget used up before n=' + n; break; }
      let r;
      try {
        r = execute({ code: o.code, raw: o.raw, entry: o.entry, mode: 'count', makeArgs: () => genFn(n),
          maxOps: o.maxOps || 3000000, timeLimit: 6000, timeRaw: true });
      } catch (e) { stopped = 'Error at n=' + n + ': ' + e.message; break; }
      if (r.error) { stopped = (r.error.limit ? 'Too slow at n=' + n + ' — ' : 'Error at n=' + n + ': ') + r.error.message; break; }
      const p = { n, ops: r.stats.steps, iters: r.stats.iters, calls: r.stats.calls, reads: r.stats.reads,
        writes: r.stats.writes, mapOps: r.stats.mapOps, mem: r.stats.peakAux, depth: r.stats.maxDepth, ms: r.rawMs,
        out: n <= 64 ? JSON.stringify(r.result) : null };
      points.push(p);
      if (cb) cb(p);
    }
    return { points, stopped };
  }

  return { execute, probe };
}
if (typeof module === 'object' && module.exports) module.exports = dsaRuntimeFactory;
