// Shared test harness: run one solution in JS / C++ / Java and return a normalized result.
const path = require('path');
const Module = require('module');
const orig = Module._resolveFilename;
Module._resolveFilename = function (r, ...a) {
  if (r === 'acorn') r = path.join(__dirname, './ref-js/acorn.js');
  return orig.call(this, r, ...a);
};
const { instrument } = require('./ref-js/instrument.js');
const rt = require('./ref-js/runtime.js')();
const exec = require('../../helper/lib/exec.js');

// serialized value -> plain JS
function deser(v) {
  if (v === null || typeof v !== 'object') return v;
  switch (v.t) {
    case 'u': return undefined;
    case 'n': return v.v === 'NaN' ? NaN : v.v === 'Infinity' ? Infinity : v.v === '-Infinity' ? -Infinity : Number(v.v);
    case 'a': if (v.n > v.v.length) throw new Error('result truncated (' + v.n + ' items)'); return v.v.map(deser);
    case 's': return v.v.map(deser);
    case 'm': return v.v.map(([k, x]) => [deser(k), deser(x)]);
    case 'o': return Object.fromEntries(v.v.map(([k, x]) => [k, deser(x)]));
    default: return null;
  }
}
const lit = s => new Function('list', 'tree', 'return (' + s + ')')(a => a, a => a);   // list([..]) / tree([..]) -> plain JSON for C++ / Java

async function runLang(lang, code, entry, argLiterals, opts = {}) {
  const mode = opts.mode || 'trace';
  if (lang === 'js') {
    const ins = instrument(code);
    const r = rt.execute({ code: ins.code, raw: code, entry, argsText: argLiterals, mode, maxOps: opts.maxOps, timeRaw: !!opts.timeRaw });
    return { error: r.error, value: r.error ? undefined : deser(r.result), after: r.error ? undefined : (r.argsAfter || []).map(deser), steps: r.steps, stats: r.stats, raw: r };
  }
  let r;
  try {
    r = await exec.run({ lang, code, entry, args: argLiterals.map(lit), mode, maxOps: opts.maxOps, timeRaw: !!opts.timeRaw });
  } catch (e) { return { error: { message: e.message, compile: true }, steps: [], stats: {} }; }
  return { error: r.error, value: r.error ? undefined : deser(r.result), after: r.error || !r.argsAfter ? undefined : r.argsAfter.map(deser), steps: r.steps, stats: r.stats, raw: r };
}

// order-insensitive compare helpers for problems with several valid answers
const canon = {
  exact: v => v,
  sorted: v => (Array.isArray(v) ? v.slice().sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)) : v),
  sortedDeep: v => (Array.isArray(v) ? v.map(x => (Array.isArray(x) ? x.slice().sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)) : x)).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)) : v),
};
function same(a, b, mode = 'exact') {
  const f = canon[mode] || canon.exact;
  const close = (x, y) => (typeof x === 'number' && typeof y === 'number') ? Math.abs(x - y) <= 1e-5 * Math.max(1, Math.abs(x), Math.abs(y)) : null;
  const eq = (x, y) => {
    const c = close(x, y); if (c !== null) return c;
    if (Array.isArray(x) && Array.isArray(y)) return x.length === y.length && x.every((e, i) => eq(e, y[i]));
    return JSON.stringify(x) === JSON.stringify(y);
  };
  return eq(f(a), f(b));
}

module.exports = { runLang, deser, lit, same, exec };
