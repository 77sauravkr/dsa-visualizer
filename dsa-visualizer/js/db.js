/* db.js — the on-device database.
   questions / solutions: your history. IndexedDB on the web (room for far more than localStorage); where IndexedDB is
   not available (the extension's sandbox, some private windows) they go through DSAStore instead.
   cache: finished run results, so the same code on the same input is not compiled and run again. Disposable. */
(function (root) {
  'use strict';
  const NAME = 'dsa-quest' + ((root.DSAAccount && root.DSAAccount.ns) || ''), VERSION = 1, TABLES = ['questions', 'solutions'];
  const CACHE_ENTRIES = 60, CACHE_CHARS = 4e6, CACHE_DAYS = 7;

  let opening;
  function open() {
    if (!opening) opening = new Promise(resolve => {
      try {
        const q = indexedDB.open(NAME, VERSION);
        q.onupgradeneeded = () => {
          // only ever ADD stores here: an upgrade must never drop what is already saved
          for (const t of TABLES) if (!q.result.objectStoreNames.contains(t)) q.result.createObjectStore(t, { keyPath: 'id' });
          if (!q.result.objectStoreNames.contains('cache')) q.result.createObjectStore('cache', { keyPath: 'id' }).createIndex('usedAt', 'usedAt');
        };
        q.onsuccess = () => { q.result.onversionchange = () => { q.result.close(); opening = null; }; resolve(q.result); };
        q.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
    return opening;
  }

  // one transaction; resolves with the request's value once the write is really committed
  function tx(db, store, mode, fn) {
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode), req = fn(t.objectStore(store));
      t.oncomplete = () => resolve(req && req.result);
      t.onerror = t.onabort = () => reject(t.error || new Error('The browser could not save. Storage may be full.'));
    });
  }

  const kv = {
    key: t => 'dsa.db.' + t,
    all: async t => (await root.DSAStore.get(kv.key(t))) || [],
    async putMany(t, records) {
      const map = new Map((await kv.all(t)).map(r => [r.id, r]));
      records.forEach(r => map.set(r.id, r));
      await root.DSAStore.set(kv.key(t), [...map.values()]);
    }
  };

  const api = {
    async all(table) { const db = await open(); return db ? tx(db, table, 'readonly', s => s.getAll()) : kv.all(table); },
    async get(table, id) { const db = await open(); return db ? tx(db, table, 'readonly', s => s.get(id)) : (await kv.all(table)).find(r => r.id === id); },
    async putMany(table, records) {
      if (!records.length) return;
      const db = await open();
      if (!db) return kv.putMany(table, records);
      await tx(db, table, 'readwrite', s => { records.forEach(r => s.put(r)); });
    },
    async backend() { return (await open()) ? 'IndexedDB' : root.DSAStore.backend; },

    async cacheGet(id) {
      const db = await open(); if (!db) return null;
      const row = await tx(db, 'cache', 'readonly', s => s.get(id));
      if (!row || Date.now() - row.madeAt > CACHE_DAYS * 864e5) return null;
      tx(db, 'cache', 'readwrite', s => { s.put(Object.assign(row, { usedAt: Date.now() })); }).catch(() => {});
      return JSON.parse(row.json);
    },
    async cachePut(id, value) {
      const json = JSON.stringify(value);                 // taken now: the app adds fields to the result while showing it
      const db = await open(); if (!db || json.length > CACHE_CHARS) return;
      await tx(db, 'cache', 'readwrite', s => {
        s.put({ id, json, madeAt: Date.now(), usedAt: Date.now() });
        const count = s.count();
        count.onsuccess = () => {
          let extra = count.result - CACHE_ENTRIES;
          if (extra > 0) s.index('usedAt').openKeyCursor().onsuccess = e => { const c = e.target.result; if (c && extra-- > 0) { s.delete(c.primaryKey); c.continue(); } };
        };
      });
    },
    async cacheClear() { const db = await open(); if (db) await tx(db, 'cache', 'readwrite', s => s.clear()); }
  };
  root.DSADB = api;
})(window);
