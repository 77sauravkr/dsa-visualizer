#!/usr/bin/env node
// Turns a DSA Quest backup into SQL for SQLite or PostgreSQL. Safe to run again: rows are upserted, the newer one wins.
//   node tools/backup-to-sql.js dsa-quest-backup.json | sqlite3 dsa.db
//   node tools/backup-to-sql.js dsa-quest-backup.json | psql "$DATABASE_URL"
'use strict';
const fs = require('fs');
const { parse } = require('../dsa-visualizer/js/library.js');

const lit = v => v == null ? 'NULL' : typeof v === 'boolean' ? (v ? '1' : '0') : typeof v === 'number' ? String(v) : "'" + String(v).replace(/\0/g, '').replace(/'/g, "''") + "'";
const TABLES = {
  questions: { time: 'updated_at', cols: [['id', 'TEXT PRIMARY KEY', 'id'], ['title', 'TEXT', 'title'], ['url', 'TEXT', 'url'], ['difficulty', 'TEXT', 'difficulty'],
    ['statement', 'TEXT', 'statement'], ['created_at', 'BIGINT', 'createdAt'], ['updated_at', 'BIGINT', 'updatedAt']] },
  solutions: { time: 'updated_at', cols: [['id', 'TEXT PRIMARY KEY', 'id'], ['question_id', 'TEXT NOT NULL', 'questionId'], ['lang', 'TEXT', 'lang'], ['code', 'TEXT', 'code'],
    ['input', 'TEXT', 'input'], ['expected', 'TEXT', 'expected'], ['accepted', 'INTEGER', 'accepted'], ['passed', 'INTEGER', 'passed'], ['total', 'INTEGER', 'total'],
    ['steps', 'BIGINT', 'steps'], ['created_at', 'BIGINT', 'createdAt'], ['updated_at', 'BIGINT', 'updatedAt']] },
  saved_workspaces: { time: 'saved_at', cols: [['id', 'TEXT PRIMARY KEY', 'id'], ['name', 'TEXT', 'name'], ['saved_at', 'BIGINT', 'ts'], ['body', 'TEXT', 'body']] },
  progress: { time: 'updated_at', cols: [['id', 'TEXT PRIMARY KEY', 'id'], ['body', 'TEXT', 'body'], ['updated_at', 'BIGINT', 'updatedAt']] }
};

function toSQL(text, now = Date.now()) {
  const b = parse(text);
  const exported = Date.parse(JSON.parse(text).exportedAt) || now;
  const rows = { questions: b.questions, solutions: b.solutions, saved_workspaces: b.saved.map(e => Object.assign({}, e, { body: JSON.stringify(e) })),
    progress: [{ id: 'game', body: JSON.stringify(b.game), updatedAt: exported }] };
  const out = ['BEGIN;'];
  for (const [name, { cols, time }] of Object.entries(TABLES)) {
    out.push(`CREATE TABLE IF NOT EXISTS ${name} (${cols.map(([c, type]) => `${c} ${type}`).join(', ')});`);
    const set = cols.slice(1).map(([c]) => `${c} = excluded.${c}`).join(', ');
    for (const r of rows[name]) out.push(`INSERT INTO ${name} (${cols.map(c => c[0]).join(', ')}) VALUES (${cols.map(c => lit(r[c[2]])).join(', ')}) ON CONFLICT (id) DO UPDATE SET ${set} WHERE excluded.${time} >= ${name}.${time};`);
  }
  out.push('COMMIT;');
  return out.join('\n') + '\n';
}

module.exports = { toSQL };
if (require.main === module) {
  if (!process.argv[2]) { console.error('usage: node tools/backup-to-sql.js <backup.json>'); process.exit(1); }
  process.stdout.write(toSQL(fs.readFileSync(process.argv[2], 'utf8')));
}
