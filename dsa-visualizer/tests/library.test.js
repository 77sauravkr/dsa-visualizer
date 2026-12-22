// Solved-question records, the backup file, and moving it into a database: nothing may be lost or injected.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const L = require('../js/library.js');
const { toSQL } = require('../../tools/backup-to-sql.js');

const q = { id: 'level:sum', title: "Ravi's coins", url: '', difficulty: 'Easy', statement: '', createdAt: 1, updatedAt: 1 };
const sol = (code, extra, now = 10) => L.attempt(q, Object.assign({ lang: 'py', code }, extra), null, now);
const game = extra => Object.assign({ xp: 0, done: {}, hinted: {}, streak: 0, lastDay: '', badges: [], combo: 0, code: {} }, extra);
const data = extra => Object.assign({ game: game(), saved: [], questions: [], solutions: [] }, extra);
const file = d => JSON.stringify(L.build(d));

test('the same code keeps its id, first date and Accepted verdict', () => {
  const first = sol('a', { accepted: true, passed: 4, total: 4 }, 10);
  const again = L.attempt(q, { lang: 'py', code: 'a', accepted: false, passed: 0, total: 1 }, first, 20);
  assert.equal(again.id, first.id);
  assert.deepEqual([again.accepted, again.passed, again.createdAt, again.updatedAt], [true, 4, 10, 20]);
  assert.notEqual(sol('b').id, first.id);
});

test('backup round trip keeps everything', () => {
  const d = data({ game: game({ xp: 90, done: { sum: { solved: true, fast: true, pure: false } }, code: { sum: { py: 'x' } } }), questions: [q], solutions: [sol('a')],
    saved: [{ id: 's1', name: 'n', ts: 5, lang: 'py', entry: 'f', args: '1', expected: '', gen: '', sizes: '', sols: [{ label: 'A', codes: { cpp: '', java: '', py: 'p' }, entry: {} }] }] });
  const back = L.parse(file(d));
  assert.deepEqual(back.solutions, d.solutions);
  assert.deepEqual(back.saved, d.saved);
  assert.deepEqual(back.questions, d.questions);
  assert.deepEqual([back.game.xp, back.game.done.sum, back.game.code.sum], [90, d.game.done.sum, { py: 'x' }]);
});

test('restore only adds: both sides survive, clashing drafts are both kept', () => {
  const mine = data({ game: game({ xp: 50, done: { a: { solved: true, fast: false, pure: true } }, code: { sum: { py: 'mine' } } }), solutions: [sol('m')] });
  const theirs = L.parse(file(data({ game: game({ xp: 20, done: { a: { solved: true, fast: true, pure: false }, b: { solved: true } }, code: { sum: { py: 'theirs' } } }), solutions: [sol('t')] })));
  const out = L.merge(mine, theirs);
  assert.equal(out.game.xp, 50);
  assert.deepEqual(out.game.done.a, { solved: true, fast: true, pure: true });
  assert.ok(out.game.done.b);
  assert.equal(out.game.code.sum.py, 'mine');
  assert.deepEqual(out.solutions.map(s => s.code).sort(), ['m', 't', 'theirs']);
  assert.equal(L.merge(out, theirs).solutions.length, 3);        // restoring twice adds nothing
});

test('foreign and hostile files are refused or cleaned', () => {
  assert.throws(() => L.parse('nope'), /not a backup/);
  assert.throws(() => L.parse('{"format":"other"}'), /not a DSA Quest/);
  assert.throws(() => L.parse('{"format":"dsa-quest-backup","version":99}'), /newer version/);
  const b = L.parse('{"format":"dsa-quest-backup","version":1,"game":{"xp":"9","done":{"__proto__":{"solved":true}},"helper":{"token":"t"}},"questions":[{"id":"x","url":"javascript:alert(1)"}]}');
  assert.equal(b.game.xp, 0);
  assert.equal(Object.keys(b.game.done).length, 0);
  assert.equal(({}).solved, undefined);
  assert.equal(b.game.helper, undefined);
  assert.equal(b.questions[0].url, '');
});

const hasSqlite = !spawnSync('sqlite3', ['-version']).error;
test('SQL import into a real database: quotes survive, re-running does not duplicate', { skip: !hasSqlite && 'sqlite3 not installed' }, () => {
  const nasty = "s = 'a'; DROP TABLE solutions; -- \\";
  const sql = toSQL(file(data({ questions: [q], solutions: [sol(nasty)] })));
  const out = execFileSync('sqlite3', [':memory:'], { input: sql + sql + "SELECT count(*) FROM solutions; SELECT code FROM solutions; SELECT title FROM questions;\n" }).toString();
  assert.equal(out, `1\n${nasty}\nRavi's coins\n`);
});

test('marks survive backup and sync: the later edit wins and foreign links are dropped', () => {
  const Lib = require('../js/library.js'), url = 'https://leetcode.com/problems/two-sum/';
  const mark = (at, extra) => Object.assign({ site: 'leetcode', n: 1, title: 'Two Sum', d: 1, star: false, done: false, note: '', sheets: [], at }, extra);
  const parsed = Lib.parse(JSON.stringify(Lib.build({ marks: { [url]: mark(5, { star: true, sheets: ['week 1'] }), 'javascript:alert(1)': mark(9) } })));
  assert.deepEqual(Object.keys(parsed.marks), [url]);
  const mine = { game: {}, saved: [], questions: [], solutions: [], deleted: {}, marks: { [url]: mark(8) } };
  assert.equal(Lib.merge(mine, parsed).marks[url].star, false);        // mine is newer: the bookmark stays off
  mine.marks[url] = mark(2);
  assert.equal(Lib.merge(mine, parsed).marks[url].star, true);
});
