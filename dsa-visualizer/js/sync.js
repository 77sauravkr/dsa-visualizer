/* sync.js — keep devices the same through /api/sync. End-to-end: a random key stays on your devices; the server gets a
   hash of it (where to store) and AES-GCM ciphertext (what to store). Nothing is sent until you turn sync on. */
(function (root) {
  'use strict';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const sha = async text => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text)));
  const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

  const newKey = () => b64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const isKey = k => /^[A-Za-z0-9_-]{43}$/.test(k);
  async function derive(key) {
    return {
      id: [...await sha('dsa-sync-id:' + key)].map(b => b.toString(16).padStart(2, '0')).join(''),
      aes: await crypto.subtle.importKey('raw', await sha('dsa-sync-enc:' + key), 'AES-GCM', false, ['encrypt', 'decrypt'])
    };
  }
  async function seal(aes, text) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, await pipe(enc.encode(text), new CompressionStream('gzip'))));
    const out = new Uint8Array(12 + body.length); out.set(iv); out.set(body, 12);
    return b64(out);
  }
  async function open(aes, blob) {
    const u = unb64(blob);
    const zipped = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, aes, u.subarray(12));
    return dec.decode(await pipe(new Uint8Array(zipped), new DecompressionStream('gzip')));
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { newKey, isKey, derive, seal, open }; return; }

  const $ = id => document.getElementById(id);
  const Store = root.DSAStore, Lib = root.DSALibrary;
  // only on the web page: not the extension, not a page served by the local helper
  const available = !root.DSA_BRIDGE && !root.DSA_HELPER && !!(root.crypto && root.crypto.subtle) && typeof CompressionStream === 'function';
  let timer, running = null;

  const config = async () => (await Store.settings()).sync || null;
  const say = msg => { $('syncText').textContent = msg; };

  async function api(method, id, body) {
    const r = await fetch('api/sync', { method, headers: Object.assign({ 'x-sync-id': id }, body ? { 'content-type': 'application/json' } : {}), body: body && JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(30000) });
    let data = null; try { data = await r.json(); } catch (e) { /* not our server */ }
    if (!data || !r.ok) throw Object.assign(new Error((data && data.error) || 'Cloud sync is not available here.'), { status: r.status });
    return data;
  }

  // pull, merge, push. Another device writing in between makes the push fail; then start again.
  async function exchange(cfg) {
    const { id, aes } = await derive(cfg.key);
    let pulled = false;
    for (let tries = 0; tries < 4; tries++) {
      await root.DSAQuest.flush();
      const started = Date.now(), remote = await api('GET', id);
      let theirs = null;
      if (remote.blob) {
        let text; try { text = await open(aes, remote.blob); } catch (e) { throw new Error('This key cannot open the cloud copy.'); }
        const before = (await Lib.snapshot()).print;
        theirs = (await Lib.import(text, { since: cfg.lastAt || 0 })).print;
        pulled = (await Lib.snapshot()).print !== before || pulled;
      }
      const mine = await Lib.snapshot();
      let rev = remote.rev;
      if (mine.print !== theirs) {
        try { rev = (await api('PUT', id, { rev, blob: await seal(aes, mine.text) })).rev; }
        catch (e) { if (e.status === 409) continue; throw e; }
      }
      await Store.setSettings({ sync: { key: cfg.key, lastAt: started, rev } });
      return pulled;
    }
    throw new Error('The cloud copy keeps changing. Try again in a moment.');
  }

  function now() {
    if (!running) running = (async () => {
      const cfg = await config(); if (!cfg || !available) return;
      try {
        if (await exchange(cfg)) await root.DSAQuest.reload();
        say('Synced at ' + new Date().toLocaleTimeString() + '.');
      } catch (e) { say('Not synced: ' + (e.name === 'TypeError' || e.name === 'TimeoutError' ? 'you seem to be offline.' : e.message)); }
    })().finally(() => { running = null; });
    return running;
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(now, 6000); };

  async function render() {
    $('syncBox').classList.toggle('hidden', !available);
    const on = !!await config();
    $('syncOff').classList.toggle('hidden', on); $('syncOn').classList.toggle('hidden', !on);
  }

  // nothing is stored until the server has answered, so a missing database or a mistyped key leaves sync off
  async function start(key, joining) {
    if (!isKey(key)) { say('That is not a sync key.'); return false; }
    try {
      say('Connecting…');
      const remote = await api('GET', (await derive(key)).id);
      if (joining && !remote.blob) { say('Nothing is stored under this key. Check that you copied all of it.'); return false; }
      await Store.setSettings({ sync: { key, lastAt: 0, rev: 0 } });
      await render(); await now();
      return true;
    } catch (e) { say(e.message); return false; }
  }
  const copy = async (text, what) => {
    try { await navigator.clipboard.writeText(text); say(what + ' copied. Send it only to yourself.'); }
    catch (e) { window.prompt('Copy this ' + what.toLowerCase() + ':', text); }
  };

  $('syncNew').onclick = () => start(newKey(), false);
  $('syncJoin').onclick = async () => { if (await start($('syncKeyIn').value.trim(), true)) $('syncKeyIn').value = ''; };
  $('syncNow').onclick = now;
  $('syncCopy').onclick = async () => copy((await config()).key, 'Sync key');
  $('syncLink').onclick = async () => copy(location.origin + location.pathname + '#sync=' + (await config()).key, 'Link');
  $('syncLeave').onclick = async () => { await Store.setSettings({ sync: null }); await render(); say('Sync is off on this device. Your data here is unchanged.'); };
  $('syncWipe').onclick = async () => {
    if (!window.confirm('Delete the copy stored in the cloud? Data on your devices stays. This cannot be undone.')) return;
    try { await api('DELETE', (await derive((await config()).key)).id); await Store.setSettings({ sync: null }); await render(); say('The cloud copy is deleted and sync is off here. Turn it off on your other devices too.'); }
    catch (e) { say(e.message); }
  };

  // "#sync=KEY" link from the other device. The part after # is never sent to any server.
  async function fromHash() {
    if (window.DSAAccount && window.DSAAccount.locked) return;          // the link is read again after sign-in
    const m = location.hash.match(/^#sync=([A-Za-z0-9_-]{43})$/);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (!available) return;
    if (!window.confirm('Join cloud sync with this key?\n\nYour solutions will be shared with every device that has it, and their code will appear here. Only continue if YOU made this link on your own device.')) return;
    $('settingsBtn').click();
    await start(m[1], true);
  }

  root.DSASync = { now, soon };
  render();
  fromHash();
  addEventListener('hashchange', fromHash);
  addEventListener('online', soon);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') soon(); else now(); });
  setTimeout(now, 1500);
})(this);
