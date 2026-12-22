/* helper.js — the runners that compile + run code, and the one the user picked.
   online   the hosted runner (no token, the server checks Origin)
   local    node helper/server.js on this computer: same origin when it serves the page, otherwise url + token from settings
   browser  Python inside this tab (js/pyrunner.js)
   Inside the browser extension, server requests go through the extension host page (window.DSA_BRIDGE). */
(function (root) {
  'use strict';
  const DEFAULT_URL = 'http://127.0.0.1:7878';
  const served = root.DSA_HELPER || null;                       // this page came from the local helper
  const local = { url: DEFAULT_URL, token: '' };
  let mode = served || root.DSA_BRIDGE || !root.DSA_API_URL ? 'local' : 'online';

  const modes = () => [
    root.DSA_API_URL ? 'online' : null,
    'local',
    root.DSA_BRIDGE || typeof Worker !== 'function' ? null : 'browser'     // the extension's sandbox cannot load Pyodide
  ].filter(Boolean);
  const target = m => m === 'online' ? { url: root.DSA_API_URL, token: '' } : served || local;

  async function call(m, path, body) {
    const cfg = target(m);
    if (root.DSA_BRIDGE) return root.DSA_BRIDGE.helper(path, body, cfg);
    let r;
    try {
      r = await fetch((cfg.url || '') + path, {
        method: body ? 'POST' : 'GET',
        headers: { 'content-type': 'application/json', 'x-dsa-token': cfg.token || '' },
        body: body ? JSON.stringify(body) : undefined,
        signal: m === 'online' ? AbortSignal.timeout(100000) : undefined      // a sleeping free-tier server needs up to ~1 minute to wake
      });
    } catch (e) { throw new Error(m === 'online' ? 'The online server did not answer (it may be waking up). Wait half a minute and try again.' : 'Could not reach the helper on your computer.'); }
    if (r.status === 401) throw Object.assign(new Error('The helper rejected the token. Paste the token printed by the helper (Saved & settings).'), { auth: true });
    if (!r.ok) { let t = ''; try { t = (await r.json()).error; } catch (e) { /* not json */ } throw new Error(t || 'Helper error ' + r.status); }
    return r.json();
  }
  const py = () => root.DSAPyRunner;

  root.DSAHelper = {
    DEFAULT_URL, served: !!served, local,
    modes,
    get mode() { return mode; },
    setMode(m) { if (modes().includes(m)) mode = m; },
    configure(c) { if (c && c.url) local.url = c.url; if (c && c.token != null) local.token = c.token; },
    health: () => mode === 'browser' ? py().health() : call(mode, '/health'),
    // problem pages cannot be read from a browser tab (CORS), so "browser" asks the online server
    problem: url => call(mode === 'browser' ? 'online' : mode, '/problem', { url }),
    analyze: (lang, code) => mode === 'browser' ? py().analyze(lang, code) : call(mode, '/analyze', { lang, code }),
    run: o => mode === 'browser' ? py().run(o) : call(mode, '/run', o),
    probe: o => mode === 'browser' ? py().probe(o) : call(mode, '/probe', o)
  };
})(window);
