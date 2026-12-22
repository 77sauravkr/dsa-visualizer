/* storage.js — saved solutions + settings.
   Extension: chrome.storage.local (via the host page when running in the sandbox). Web: localStorage.
   Size: a saved workspace (2 solutions x 3 languages + input) is about 3-6 KB; chrome.storage.local allows 10 MB,
   i.e. roughly 2,000 saved workspaces. */
(function (root) {
  'use strict';
  const QUOTA = 10485760;           // chrome.storage.local default quota (bytes)
  const KEY = 'dsa.saved', SET = 'dsa.settings';
  const NS = (root.DSAAccount && root.DSAAccount.ns) || '';         // one space per login (account.js)

  const backend = (() => {
    if (root.DSA_BRIDGE) return {
      name: 'chrome.storage.local', get: k => root.DSA_BRIDGE.storage('get', k), set: (k, v) => root.DSA_BRIDGE.storage('set', k, v),
      bytes: () => root.DSA_BRIDGE.storage('bytes'), quota: QUOTA
    };
    if (root.chrome && root.chrome.storage && root.chrome.storage.local) {
      const area = root.chrome.storage.local;
      return {
        name: 'chrome.storage.local', quota: QUOTA,
        get: k => new Promise(r => area.get(k, o => r(o[k]))),
        set: (k, v) => new Promise(r => area.set({ [k]: v }, () => r(true))),
        bytes: () => new Promise(r => area.getBytesInUse(null, b => r(b)))
      };
    }
    return {
      name: 'localStorage', quota: 5 * 1024 * 1024,
      get: async k => { try { return JSON.parse(localStorage.getItem(k + NS)); } catch (e) { return undefined; } },
      set: async (k, v) => { localStorage.setItem(k + NS, JSON.stringify(v)); return true; },
      bytes: async () => { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('dsa.')) n += k.length + localStorage.getItem(k).length; } return n * 2; }
    };
  })();

  root.DSAStore = {
    backend: backend.name,
    get: k => backend.get(k),
    set: (k, v) => backend.set(k, v),
    async list() { return (await backend.get(KEY)) || []; },
    async save(entry) {
      const all = await this.list();
      entry.id = entry.id || 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      entry.ts = Date.now();
      const i = all.findIndex(e => e.id === entry.id);
      if (i >= 0) all[i] = entry; else all.unshift(entry);
      await backend.set(KEY, all);
      return entry;
    },
    async remove(id) {
      await backend.set(KEY, (await this.list()).filter(e => e.id !== id));
      // remembered, so that syncing does not bring it back from another device
      await this.setSettings({ deleted: Object.assign({}, (await this.settings()).deleted, { [id]: Date.now() }) });
    },
    async settings() { return (await backend.get(SET)) || {}; },
    async setSettings(s) { await backend.set(SET, Object.assign(await this.settings(), s)); },
    async usage() { return { bytes: await backend.bytes(), quota: backend.quota }; }
  };
})(window);
