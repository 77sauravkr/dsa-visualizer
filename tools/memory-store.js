// The same four operations as the database in api/sync.js, held in memory (tests and tools/dev-server.js).
module.exports = () => {
  const rows = new Map();
  return {
    rows,
    get: async id => rows.get(id),
    insert: async (id, blob) => !rows.has(id) && !!rows.set(id, { rev: 1, blob }),
    update: async (id, rev, blob) => (rows.get(id) || {}).rev === rev && !!rows.set(id, { rev: rev + 1, blob }),
    remove: async id => { rows.delete(id); }
  };
};
