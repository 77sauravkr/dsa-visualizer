/* runner.js — runs the runtime inside a throw-away Web Worker (sandbox: no network, killable). */
(function (root) {
  'use strict';

  function workerSource() {
    return `
      const api = (${dsaRuntimeFactory.toString()})();
      // user code gets no network access
      try { self.fetch = undefined; self.XMLHttpRequest = undefined; self.WebSocket = undefined; self.importScripts = undefined; self.EventSource = undefined; } catch (e) {}
      self.onmessage = e => {
        const m = e.data;
        try {
          if (m.type === 'run') {
            self.postMessage({ id: m.id, type: 'done', result: api.execute(m) });
          } else if (m.type === 'probe') {
            const r = api.probe(m, p => self.postMessage({ id: m.id, type: 'progress', p }));
            self.postMessage({ id: m.id, type: 'done', result: r });
          }
        } catch (err) {
          self.postMessage({ id: m.id, type: 'fatal', error: String(err && err.message || err) });
        }
      };`;
  }

  let seq = 0;
  function call(payload, timeoutMs, onProgress) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([workerSource()], { type: 'text/javascript' }));
      const w = new Worker(url);
      const id = ++seq;
      let done = false;
      const finish = (fn, v) => { if (done) return; done = true; clearTimeout(timer); w.terminate(); URL.revokeObjectURL(url); fn(v); };
      const timer = setTimeout(() => finish(reject, new Error('Timed out after ' + (timeoutMs / 1000) + 's — the code probably loops forever.')), timeoutMs);
      w.onmessage = e => {
        const m = e.data;
        if (m.id !== id) return;
        if (m.type === 'progress') onProgress && onProgress(m.p);
        else if (m.type === 'done') finish(resolve, m.result);
        else if (m.type === 'fatal') finish(reject, new Error(m.error));
      };
      w.onerror = e => finish(reject, new Error(e.message || 'Worker error'));
      w.postMessage(Object.assign({ id }, payload));
    });
  }

  root.DSARunner = {
    run: (payload, timeoutMs = 15000) => call(Object.assign({ type: 'run' }, payload), timeoutMs),
    probe: (payload, onProgress, timeoutMs = 40000) => call(Object.assign({ type: 'probe' }, payload), timeoutMs, onProgress)
  };
})(self);
