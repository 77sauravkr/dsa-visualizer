// Host page: the only part with chrome.* access. The app runs in a sandboxed iframe (it needs eval to run your
// JavaScript and generator code) and reaches storage and the local helper through these messages.
const frame = document.getElementById('f');
const DEFAULT_URL = 'http://127.0.0.1:7878';

async function handle(m) {
  if (m.kind === 'storage') {
    const area = chrome.storage.local;
    if (m.op === 'get') return (await area.get(m.key))[m.key];
    if (m.op === 'set') { await area.set({ [m.key]: m.value }); return true; }
    if (m.op === 'bytes') return area.getBytesInUse(null);
  }
  if (m.kind === 'helper') {
    const cfg = m.cfg || {};
    const base = (cfg.url || DEFAULT_URL).replace(/\/$/, '');
    const r = await fetch(base + m.path, {
      method: m.body ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json', 'x-dsa-token': cfg.token || '' },
      body: m.body ? JSON.stringify(m.body) : undefined
    });
    if (r.status === 401) return { __error: 'The helper rejected the token. Paste the token printed by the helper (Saved & settings).', auth: true };
    if (!r.ok) return { __error: 'Helper error ' + r.status };
    return r.json();
  }
  throw new Error('unknown request');
}

window.addEventListener('message', async e => {
  if (e.source !== frame.contentWindow || !e.data || !e.data.__dsa) return;
  const m = e.data;
  let result, error;
  try { result = await handle(m); } catch (err) { error = String(err && err.message || err); if (m.kind === 'helper') error = 'Cannot reach the helper at ' + ((m.cfg && m.cfg.url) || DEFAULT_URL) + ' — start it with: node helper/server.js'; }
  frame.contentWindow.postMessage({ __dsa: 1, id: m.id, result, error }, '*');
});
