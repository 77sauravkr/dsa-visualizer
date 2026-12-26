/* library.js — your solved questions, and the backup file.
   Records are flat, have string ids and timestamps, so they map one-to-one onto database tables (tools/backup-to-sql.js).
   The pure parts (no DOM, no storage) are tested in tests/library.test.js. */
(function (root) {
  'use strict';
  const FORMAT = 'dsa-quest-backup', VERSION = 1, LANGS = ['cpp', 'java', 'py'];
  const Cases = typeof module !== 'undefined' && module.exports ? require('./cases.js') : root.DSACases;

  function hash(text) {                                   // cyrb53: short, stable ids from content (not for security)
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36) + '-' + text.length.toString(36);
  }
  const solutionId = (questionId, lang, code) => hash(JSON.stringify([questionId, lang, code]));

  // the records for one test run. `before` is the stored record with the same code, if any.
  function attempt(question, a, before, now = Date.now()) {
    const s = { id: solutionId(question.id, a.lang, a.code), questionId: question.id, lang: a.lang, code: a.code, input: a.input || '', expected: a.expected || '',
      accepted: !!a.accepted, passed: a.passed || 0, total: a.total || 0, steps: a.steps == null ? null : a.steps, createdAt: before ? before.createdAt : now, updatedAt: now };
    // the same code accepted once stays accepted: a later run on a hand-typed case must not erase that
    if (before && before.accepted && !s.accepted) Object.assign(s, { accepted: true, passed: before.passed, total: before.total, input: before.input, expected: before.expected, steps: before.steps });
    return s;
  }

  // ---------- reading a backup file: everything in it is untrusted ----------
  const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  const str = (x, max = 200000) => typeof x === 'string' ? x.slice(0, max) : '';
  const num = x => Number.isFinite(x) && x >= 0 ? x : 0;
  const key = k => /^[\w-]{1,60}$/.test(k) && !['__proto__', 'constructor', 'prototype'].includes(k);
  const list = x => Array.isArray(x) ? x.filter(e => e && typeof e === 'object') : [];
  const codes = c => Object.fromEntries(LANGS.map(l => [l, str(obj(c)[l])]));

  const date = x => /^\d{4}-\d\d-\d\d$/.test(x) ? x : '';
  const byKey = (o, fn) => Object.fromEntries(Object.entries(obj(o)).filter(([k]) => key(k)).map(([k, v]) => [k, fn(v)]));
  const cleanDeleted = o => Object.fromEntries(Object.entries(obj(o)).filter(([k, v]) => key(k) && num(v)));
  const cleanQuestion = q => ({ id: str(q.id, 400), title: str(q.title, 200), url: /^https:\/\//.test(q.url) ? str(q.url, 400) : '', difficulty: str(q.difficulty, 20),
    statement: str(q.statement, 40000), createdAt: num(q.createdAt), updatedAt: num(q.updatedAt) });
  const cleanSaved = e => ({ id: str(e.id, 60), name: str(e.name, 120), ts: num(e.ts), lang: LANGS.includes(e.lang) ? e.lang : 'cpp', entry: str(e.entry, 100) || null,
    args: str(e.args), expected: str(e.expected), gen: str(e.gen, 4000), sizes: str(e.sizes, 400),
    sols: list(e.sols).slice(0, 2).map(s => ({ label: str(s.label, 60), codes: codes(s.codes), entry: Object.fromEntries(LANGS.map(l => [l, str(obj(s.entry)[l], 100)]).filter(x => x[1])) })) });
  const cleanSolution = s => ({ id: str(s.id, 60), questionId: str(s.questionId, 400), lang: LANGS.includes(s.lang) ? s.lang : 'cpp', code: str(s.code), input: str(s.input),
    expected: str(s.expected), accepted: s.accepted === true, passed: num(s.passed), total: num(s.total), steps: Number.isFinite(s.steps) ? s.steps : null,
    createdAt: num(s.createdAt), updatedAt: num(s.updatedAt) });

  // your own marks on problems (bookmark, solved, note, sheets), keyed by the problem's link
  const MARK_URL = /^https:\/\/(leetcode\.com|www\.geeksforgeeks\.org|takeuforward\.org|www\.naukri\.com|dsa-visualizer-nu-nine\.vercel\.app)\/\S{1,300}$/;
  const cleanMarks = o => Object.fromEntries(Object.entries(obj(o)).filter(([k]) => MARK_URL.test(k)).slice(0, 5000).map(([k, v]) => [k, {
    site: str(obj(v).site, 20), n: num(obj(v).n), title: str(obj(v).title, 200), d: Math.min(3, num(obj(v).d)), star: obj(v).star === true, done: obj(v).done === true,
    note: str(obj(v).note, 4000), sheets: (Array.isArray(obj(v).sheets) ? obj(v).sheets : []).filter(x => typeof x === 'string' && x).map(x => x.slice(0, 40)).slice(0, 20), at: num(obj(v).at) }]));
  // per problem the later edit wins, so taking a bookmark off syncs too
  function mergeMarks(mine = {}, theirs = {}) {
    const out = Object.assign({}, mine);
    for (const [k, v] of Object.entries(theirs)) if (!out[k] || v.at > out[k].at) out[k] = v;
    return out;
  }

  function parse(text) {
    let b; try { b = JSON.parse(text); } catch (e) { throw new Error('This is not a backup file.'); }
    if (!b || b.format !== FORMAT) throw new Error('This is not a DSA Quest backup file.');
    if (b.version > VERSION) throw new Error('This backup was made by a newer version of the app. Reload the page and try again.');
    const g = obj(b.game);
    const flags = o => ({ solved: o.solved === true, fast: o.fast === true, pure: o.pure === true });
    return {
      game: {
        xp: num(g.xp), streak: num(g.streak), lastDay: date(g.lastDay), combo: num(g.combo), mute: g.mute === true, open: g.open === true,
        codeAt: byKey(g.codeAt, v => Object.fromEntries(LANGS.map(l => [l, num(obj(v)[l])]).filter(x => x[1]))),
        days: Object.fromEntries(Object.entries(obj(g.days)).filter(([k, v]) => date(k) && num(v))),
        review: byKey(g.review, v => ({ stage: num(obj(v).stage), due: date(obj(v).due) })),
        contests: list(g.contests).slice(0, 20).map(r => ({ at: num(r.at), score: num(r.score), solved: num(r.solved), total: num(r.total), seconds: num(r.seconds), xp: num(r.xp),
          ids: (Array.isArray(r.ids) ? r.ids : []).filter(x => typeof x === 'string' && key(x)).slice(0, 3), rival: Number.isFinite(r.rival) && r.rival >= 0 ? r.rival : null })),
        more: byKey(g.more, v => Math.min(3, num(v))), misses: byKey(g.misses, num), guessed: byKey(g.guessed, v => v === true),
        done: Object.fromEntries(Object.entries(obj(g.done)).filter(([k]) => key(k)).map(([k, v]) => [k, flags(obj(v))])),
        cases: list(g.cases).slice(0, Cases.TOTAL).map(c => ({ id: key(c.id) ? c.id : '', q: str(c.q, 400), input: str(c.input, 20000), expected: str(c.expected, 20000), gone: c.gone === true, made: num(c.made), at: num(c.at) })).filter(c => c.id && c.q),
        clearedAt: num(g.clearedAt),
        mistakes: list(g.mistakes).slice(0, 100).map(m => ({ kind: str(m.kind, 20), id: key(m.id) ? m.id : '', title: str(m.title, 200), at: num(m.at) })).filter(m => m.kind && m.title),
        hinted: Object.fromEntries(Object.entries(obj(g.hinted)).filter(([k, v]) => key(k) && v === true)),
        badges: (Array.isArray(g.badges) ? g.badges : []).filter(x => typeof x === 'string' && key(x)),
        code: Object.fromEntries(Object.entries(obj(g.code)).filter(([k]) => key(k)).map(([k, v]) => [k, Object.fromEntries(LANGS.map(l => [l, str(obj(v)[l])]).filter(x => x[1]))]))
      },
      deleted: cleanDeleted(b.deleted),
      marks: cleanMarks(b.marks),
      city: byKey(b.city, v => v === true),
      saved: list(b.saved).map(cleanSaved).filter(e => e.id && e.sols.length),
      questions: list(b.questions).map(cleanQuestion).filter(q => q.id),
      solutions: list(b.solutions).map(cleanSolution).filter(s => s.id && s.questionId && s.code)
    };
  }

  const build = (data, now = new Date()) => ({ format: FORMAT, version: VERSION, exportedAt: now.toISOString(),
    game: data.game || {}, deleted: data.deleted || {}, marks: data.marks || {}, city: data.city || {}, saved: data.saved || [], questions: data.questions || [], solutions: data.solutions || [] });

  // newest copy of each id wins; nothing that is only on one side is dropped
  function mergeById(mine, theirs, time) {
    const map = new Map(mine.map(r => [r.id, r]));
    for (const r of theirs) { const old = map.get(r.id); if (!old || r[time] > old[time]) map.set(r.id, r); }
    return [...map.values()];
  }

  // Restoring a backup only adds: your draft stays in the editor and a different one is kept as a solution record.
  // Syncing (since = time of the last sync) takes the newer draft; if both devices changed it since then, the older one
  // is kept as a record too. Deleted saved items stay deleted when syncing.
  function merge(mine, theirs, { now = Date.now(), since = null, xpFloor } = {}) {
    const a = mine.game || {}, b = theirs.game, sync = since != null, done = Object.assign({}, a.done);
    for (const [k, v] of Object.entries(b.done)) { const o = done[k] || {}; done[k] = { solved: !!(o.solved || v.solved), fast: !!(o.fast || v.fast), pure: !!(o.pure || v.pure) }; }
    const newer = b.lastDay > (a.lastDay || '') ? b : a, code = {}, codeAt = {}, spare = [], questions = [];
    for (const id of new Set([...Object.keys(a.code || {}), ...Object.keys(b.code)])) {
      const x = (a.code || {})[id] || {}, y = b.code[id] || {}, xt = (a.codeAt || {})[id] || {}, yt = (b.codeAt || {})[id] || {};
      code[id] = {};
      for (const lang of new Set([...Object.keys(x), ...Object.keys(y)])) {
        const theirsWins = !x[lang] || (sync && y[lang] && (yt[lang] || 0) > (xt[lang] || 0));
        code[id][lang] = theirsWins ? y[lang] : x[lang];
        const at = (theirsWins ? yt : xt)[lang];
        if (at) (codeAt[id] = codeAt[id] || {})[lang] = at;
        if (!x[lang] || !y[lang] || x[lang] === y[lang]) continue;
        if (sync && !((xt[lang] || 0) > since && (yt[lang] || 0) > since)) continue;
        const q = 'level:' + id;
        questions.push({ id: q, title: id, url: '', difficulty: '', statement: '', createdAt: now, updatedAt: 0 });
        spare.push(attempt({ id: q }, { lang, code: theirsWins ? x[lang] : y[lang] }, null, now));
      }
    }
    const review = Object.assign({}, a.review);
    for (const [k, v] of Object.entries(b.review || {})) { const o = review[k]; if (!o || v.stage > o.stage || (v.stage === o.stage && v.due > o.due)) review[k] = v; }
    const days = Object.assign({}, a.days);
    for (const [k, v] of Object.entries(b.days || {})) days[k] = Math.max(days[k] || 0, v);
    const contests = [...new Map([...(b.contests || []), ...(a.contests || [])].map(r => [r.at, r])).values()].sort((x, y) => y.at - x.at).slice(0, 20);
    const most = (x = {}, y = {}) => { const out = Object.assign({}, x); for (const [k, v] of Object.entries(y)) out[k] = Math.max(out[k] || 0, v); return out; };
    // both devices' notes, minus what was cleared on either since
    const clearedAt = Math.max(a.clearedAt || 0, b.clearedAt || 0);
    const mistakes = [...new Map([...(a.mistakes || []), ...b.mistakes].map(m => [m.at + m.kind, m])).values()].filter(m => m.at > clearedAt).sort((x, y) => y.at - x.at).slice(0, 100);
    const game = Object.assign({}, a, {
      mistakes, clearedAt, cases: Cases.merge(a.cases, b.cases, sync, now),
      open: !!(a.open || b.open),
      more: most(a.more, b.more), misses: most(a.misses, b.misses), guessed: Object.assign({}, b.guessed, a.guessed),
      xp: Math.max(a.xp || 0, b.xp, xpFloor ? xpFloor(done) : 0), streak: newer.streak || 0, lastDay: newer.lastDay || '', combo: Math.max(a.combo || 0, b.combo),
      done, hinted: Object.assign({}, b.hinted, a.hinted), badges: [...new Set([...(a.badges || []), ...b.badges])], code, codeAt, review, days, contests
    });
    const deleted = Object.assign({}, mine.deleted);
    for (const [k, v] of Object.entries(theirs.deleted || {})) deleted[k] = Math.max(deleted[k] || 0, v);
    let saved = mergeById(mine.saved, theirs.saved, 'ts');
    if (sync) saved = saved.filter(e => !(deleted[e.id] >= e.ts));
    else for (const e of theirs.saved) if (deleted[e.id]) { delete deleted[e.id]; saved = saved.map(x => x.id === e.id ? Object.assign({}, x, { ts: now }) : x); }
    const solutions = mergeById(mine.solutions, theirs.solutions.concat(spare.filter(s => !theirs.solutions.some(t => t.id === s.id))), 'updatedAt');
    return { game, deleted, marks: mergeMarks(mine.marks, theirs.marks), city: Object.assign({}, mine.city, theirs.city), saved, questions: mergeById(mine.questions, theirs.questions.concat(questions), 'updatedAt'), solutions };
  }

  // the same data always gives the same text, whatever order it arrived in: used to skip needless uploads
  function fingerprint(data) {
    const stable = v => Array.isArray(v) ? v.map(stable).sort((p, q) => JSON.stringify(p) < JSON.stringify(q) ? -1 : 1)
      : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => k !== 'mute').map(k => [k, stable(v[k])])) : v;
    const d = build(data);
    delete d.exportedAt;
    return hash(JSON.stringify(stable(d)));
  }

  const api = { FORMAT, VERSION, hash, solutionId, attempt, parse, build, merge, fingerprint };

  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // ---------- storage-backed operations ----------
  const DB = root.DSADB, Store = root.DSAStore;
  api.record = async (question, a) => {
    const now = Date.now(), old = await DB.get('questions', question.id);
    await DB.putMany('questions', [Object.assign({ url: '', difficulty: '', statement: '' }, old, question, { createdAt: old ? old.createdAt : now, updatedAt: now })]);
    await DB.putMany('solutions', [attempt(question, a, await DB.get('solutions', solutionId(question.id, a.lang, a.code)), now)]);
    // ask the browser not to throw this data away when the disk runs low
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  };
  // questions with their solutions, latest first
  api.list = async () => {
    const [qs, sols] = await Promise.all([DB.all('questions'), DB.all('solutions')]);
    return qs.map(q => ({ q, sols: sols.filter(s => s.questionId === q.id).sort((x, y) => y.accepted - x.accepted || y.updatedAt - x.updatedAt) }))
      .filter(e => e.sols.length).sort((x, y) => Math.max(...y.sols.map(s => s.updatedAt)) - Math.max(...x.sols.map(s => s.updatedAt)));
  };
  // the helper token, runner choice and sync key stay out: a backup file may be shared
  async function everything() {
    const set = await Store.settings();
    return { game: set.game, deleted: set.deleted, marks: set.marks, city: set.city, saved: await Store.list(), questions: await DB.all('questions'), solutions: await DB.all('solutions') };
  }
  api.export = async () => JSON.stringify(build(await everything()), null, 1);
  // compared in the same cleaned form the other side is read in, or every sync would look like a change
  api.snapshot = async () => { const text = JSON.stringify(build(await everything())); return { text, print: fingerprint(parse(text)) }; };
  // XP can never be less than the stars on the map are worth
  const xpFloor = done => root.DSALevels.ALL.reduce((a, l) => a + root.DSAGame.stars(done[l.id]) * root.DSAGame.BASE[l.diff] / 3, 0);
  api.import = async (text, { since = null } = {}) => {
    const incoming = parse(text), mine = await everything(), out = merge(mine, incoming, { since, xpFloor });
    await DB.putMany('questions', out.questions);
    await DB.putMany('solutions', out.solutions);
    await Store.set('dsa.saved', out.saved);
    await Store.setSettings({ game: out.game, deleted: out.deleted, marks: out.marks, city: out.city });
    if (root.DSACity) root.DSACity.card();
    return { solutions: out.solutions.length - mine.solutions.length, saved: out.saved.length - mine.saved.length, print: fingerprint(incoming) };
  };
  root.DSALibrary = api;
})(this);
