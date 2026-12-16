/* bridge-sandbox.js — only loaded inside the browser extension's sandboxed page.
   Storage and the local helper are reached through the extension's host page via postMessage. */
(function (root) {
  'use strict';
  let seq = 0; const pending = new Map();
  root.addEventListener('message', e => {
    const m = e.data;
    if (!m || !m.__dsa || !pending.has(m.id)) return;
    const p = pending.get(m.id); pending.delete(m.id);
    if (m.error) p.reject(Object.assign(new Error(m.error), { unreachable: true })); else p.resolve(m.result);
  });
  const ask = msg => new Promise((resolve, reject) => {
    const id = ++seq; pending.set(id, { resolve, reject });
    root.parent.postMessage(Object.assign({ __dsa: 1, id }, msg), '*');
  });
  root.DSA_BRIDGE = {
    storage: (op, key, value) => ask({ kind: 'storage', op, key, value }),
    async helper(path, body, cfg) {
      const r = await ask({ kind: 'helper', path, body, cfg: { url: cfg.url, token: cfg.token } });
      if (r && r.__error) throw Object.assign(new Error(r.__error), { auth: !!r.auth });
      return r;
    }
  };
})(window);
