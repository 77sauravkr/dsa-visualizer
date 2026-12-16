/* helper.js — talks to the local helper (node helper/server.js) that compiles + runs C++ and Java.
   Three ways to reach it:
   1. served by the helper itself      -> same origin, token injected into the page (window.DSA_HELPER)
   2. inside the browser extension     -> requests go through the extension host page (window.DSA_BRIDGE)
   3. opened from elsewhere            -> url + token saved in settings */
(function (root) {
  'use strict';
  const cfg = { url: '', token: '' };
  if (root.DSA_HELPER) Object.assign(cfg, root.DSA_HELPER);
  else if (root.DSA_API_URL && !root.DSA_BRIDGE) cfg.url = root.DSA_API_URL;     // hosted runner: no token, the server checks Origin
  const hosted = () => !root.DSA_HELPER && !!root.DSA_API_URL && cfg.url === root.DSA_API_URL && !cfg.token;

  async function call(path, body) {
    if (root.DSA_BRIDGE) return root.DSA_BRIDGE.helper(path, body, cfg);
    let r;
    try {
      r = await fetch((cfg.url || '') + path, {
        method: body ? 'POST' : 'GET',
        headers: { 'content-type': 'application/json', 'x-dsa-token': cfg.token || '' },
        body: body ? JSON.stringify(body) : undefined,
        signal: hosted() ? AbortSignal.timeout(100000) : undefined      // a sleeping free-tier server needs up to ~1 minute to wake
      });
    } catch (e) { throw new Error(hosted() ? 'The online runner did not answer (it may be waking up). Wait half a minute and try again.' : 'Could not reach the helper.'); }
    if (r.status === 401) throw Object.assign(new Error('The helper rejected the token. Paste the token printed by the helper (Settings).'), { auth: true });
    if (!r.ok) { let m = ''; try { m = (await r.json()).error; } catch (e) { /* not json */ } throw new Error(m || 'Helper error ' + r.status); }
    return r.json();
  }

  root.DSAHelper = {
    cfg, hosted,
    configure(c) { Object.assign(cfg, c); },
    health: () => call('/health'),
    problem: url => call('/problem', { url }),
    analyze: (lang, code) => call('/analyze', { lang, code }),
    run: o => call('/run', o),
    probe: o => call('/probe', o)
  };
})(window);
