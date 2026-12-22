/* generator.js — runs the "input generator" (n => [args…]) away from the page.
   The generator is real JavaScript and can come from a share link, so it runs in a Worker: no page, no localStorage
   (where the local helper's token is kept). The extension's sandboxed page is already isolated, so it evaluates directly. */
(function (root) {
  'use strict';
  const BODY = 'const list = a => a, tree = a => a;\n' +
    'onmessage = e => { try { const f = new Function("list", "tree", "return (" + e.data.gen + ")")(list, tree);' +
    ' postMessage({ runs: e.data.sizes.map(n => ({ n, args: f(n) })) }); } catch (x) { postMessage({ error: String(x && x.message || x) }); } };';

  function direct(gen, sizes) {
    const f = new Function('list', 'tree', 'return (' + gen + ')')(a => a, a => a);
    return sizes.map(n => ({ n, args: f(n) }));
  }

  root.DSAGenerator = {
    runs(gen, sizes) {
      if (root.DSA_BRIDGE) return Promise.resolve().then(() => direct(gen, sizes));
      return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(new Blob([BODY], { type: 'text/javascript' }));
        const w = new Worker(url);
        const done = (fn, v) => { clearTimeout(timer); w.terminate(); URL.revokeObjectURL(url); fn(v); };
        const timer = setTimeout(() => done(reject, new Error('it took longer than 5 seconds')), 5000);
        w.onmessage = e => e.data.error ? done(reject, new Error(e.data.error)) : done(resolve, e.data.runs);
        w.onerror = e => done(reject, new Error(e.message || 'it could not be run'));
        w.postMessage({ gen, sizes });
      });
    }
  };
})(window);
