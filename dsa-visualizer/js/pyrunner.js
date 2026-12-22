/* pyrunner.js — the "This browser" runner: Python only, nothing to install, nothing sent to a server.
   Same request/response shapes as the helper, so the rest of the app cannot tell the difference. */
(function (root) {
  'use strict';
  let worker = null, ready = null, seq = 0;
  const pending = new Map();
  const ONLY_PY = 'Only Python can run inside the browser. For C++ or Java, switch to Server or My PC.';

  function stop(reason) {
    if (worker) worker.terminate();
    worker = null; ready = null;
    for (const p of pending.values()) p.reject(new Error(reason));
    pending.clear();
  }

  function start() {
    if (ready) return ready;
    ready = new Promise((resolve, reject) => {
      const failed = why => { stop(why); reject(new Error('Python could not be loaded in this browser (' + why + '). Check your internet connection, or pick another runner.')); };
      try { worker = new Worker('js/pyworker.js', { type: 'module' }); } catch (e) { failed(e.message); return; }
      worker.onerror = e => failed(e.message || 'download failed');
      worker.onmessage = e => {
        const m = e.data;
        if (m.ready === true) { resolve(m.version); return; }
        if (m.ready === false) { failed(m.error); return; }
        const p = pending.get(m.id); if (!p) return;
        pending.delete(m.id);
        if (m.error) { p.reject(new Error(m.error)); if (m.fatal) stop('Python restarted'); }
        else p.resolve(JSON.parse(m.out));
      };
    });
    return ready;
  }

  // one request to the worker; a run that never comes back is killed with the worker
  async function ask(msg, ms) {
    await start();
    const id = ++seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pending.delete(id); stop('Python restarted'); reject(new Error('Timed out — the program probably loops forever.')); }, ms);
      pending.set(id, { resolve: v => { clearTimeout(timer); resolve(v); }, reject: e => { clearTimeout(timer); reject(e); } });
      worker.postMessage(Object.assign({ id }, msg));
    });
  }

  const emptyStats = () => ({ steps: 0, iters: 0, calls: 0, maxDepth: 0, reads: 0, writes: 0, mapOps: 0, peakAux: 0, hits: {}, noRW: true });
  const crashed = e => ({
    error: { name: 'Crash', limit: false, message: /call stack|recursion|memory/i.test(e.message) ? 'The browser ran out of stack or memory: very deep recursion needs the Server or My PC runner.' : e.message },
    result: null, argsAfter: null, steps: [], logs: [], rawMs: null, truncated: false, stats: emptyStats()
  });

  async function trace(o, control) {
    const t0 = Date.now();
    let data;
    try { data = await ask({ op: 'run', code: o.code, control }, control.timeLimit + 14000); }
    catch (e) { return crashed(e); }
    const byId = new Map((data.frames || []).map(f => [f.id, f]));
    for (const s of data.steps) s.stack = (s.stack || []).map(id => byId.get(id)).filter(Boolean);
    delete data.frames;
    data.logs = []; data.ms = Date.now() - t0;
    data.truncated = data.stats.steps > data.steps.length && control.mode === 'trace';
    return data;
  }

  const control = (o, args, extra) => Object.assign({ mode: 'trace', maxTrace: 3000, maxOps: o.maxOps || 3000000, timeLimit: 8000, time: false, entry: o.entry, args }, extra);

  async function analyze(lang, code) {
    if (lang !== 'py') return { functions: [], indexMap: {}, error: ONLY_PY };
    const a = await ask({ op: 'analyze', code }, 20000);
    if (a.error) return { functions: [], indexMap: {}, hasError: true, error: a.error };
    // the same list the helper builds (helper/lib/exec.js listPy)
    const lib = /^(ListNode|TreeNode|Solution)$/;
    const designs = Object.values(a.classes).filter(c => !lib.test(c.name) && a.functions.some(f => f.cls === c.name && f.access === 'public'))
      .map(c => ({ name: c.name, cls: c.name, params: [], design: true, ret: '', line: 0 }));
    const hasMain = a.functions.some(f => f.name === 'main' && !f.cls);
    const programs = hasMain || !/\binput\s*\(|sys\.stdin|raw_input/.test(code) ? [] : [{ name: 'main', cls: null, params: [], program: true, ret: '', line: 0 }];
    const fns = a.functions.map(f => (f.name === 'main' && !f.cls ? Object.assign(f, { program: true }) : f));
    return { functions: fns.concat(designs, programs), indexMap: a.indexMap, hasError: false };
  }

  async function run(o) {
    if (o.lang !== 'py') return { compileError: { message: ONLY_PY, line: null } };
    const res = await trace(o, control(o, o.args, { mode: o.mode || 'trace', maxTrace: o.maxTrace || 3000 }));
    if (o.timeRaw && !res.error && o.entry !== 'main') {
      const raw = await trace(o, control(o, o.args, { mode: 'count', time: true }));
      res.rawMs = raw.rawMs;
    }
    return res;
  }

  async function probe(o) {
    if (o.lang !== 'py') return { compileError: { message: ONLY_PY, line: null } };
    const points = []; let stopped = null; const t0 = Date.now();
    for (const r of o.runs) {
      if (Date.now() - t0 > 60000) { stopped = 'Time budget used up before n=' + r.n; break; }
      const c = await trace(o, control(o, r.args, { mode: 'count', timeLimit: 6000 }));
      if (c.error) { stopped = (c.error.limit ? 'Too slow at n=' + r.n + ' — ' : 'Error at n=' + r.n + ': ') + c.error.message; break; }
      const t = await trace(o, control(o, r.args, { mode: 'count', time: true, timeLimit: 6000 }));
      points.push({ n: r.n, ops: c.stats.steps, iters: c.stats.iters, calls: c.stats.calls, reads: 0, writes: 0, mapOps: 0, mem: c.stats.peakAux,
        depth: c.stats.maxDepth, ms: t.rawMs, out: r.n <= 64 ? JSON.stringify(c.result) : null });
    }
    return { points, stopped };
  }

  root.DSAPyRunner = {
    health: async () => ({ ok: true, browser: true, cpp: null, java: null, py: 'Python ' + await start() + ' (in this browser)' }),
    analyze, run, probe
  };
})(window);
