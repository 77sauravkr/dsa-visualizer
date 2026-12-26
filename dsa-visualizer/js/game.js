/* game.js — XP, stars, streak and badges. Pure functions on a plain state object (tested in tests/levels.test.js). */
(function (root) {
  'use strict';
  const BASE = { Easy: 60, Medium: 120, Hard: 240 };
  const RANKS = ['Rookie', 'Apprentice', 'Coder', 'Solver', 'Ninja', 'Master', 'Grandmaster', 'Legend'];
  const BADGES = {
    first: ['First Blood', 'Solve your first level'],
    fast: ['Speed Demon', 'Beat the step budget on 5 levels'],
    pure: ['No Hints Needed', 'Solve 5 levels without a hint'],
    boss: ['Boss Slayer', 'Defeat a boss'],
    world: ['World Cleared', 'Solve every level in a world'],
    streak3: ['On Fire', '3 day streak'],
    streak7: ['Unstoppable', '7 day streak'],
    oracle: ['Oracle', 'Guess 10 next steps in a row']
  };
  const fresh = () => ({ xp: 0, done: {}, hinted: {}, streak: 0, lastDay: '', badges: [], combo: 0, mute: false, open: false, code: {}, codeAt: {}, days: {}, review: {}, contests: [], contest: null, more: {}, misses: {}, guessed: {}, mistakes: [], cases: [] });
  const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return day(new Date(y, m - 1, d + n)); };
  // revision: a solved level comes back after 3 days, again 4 days later, and a last time two weeks after that
  const GAPS = [3, 4, 14], REVISE_XP = 20;
  // levels solved before revision existed are put on the schedule from today
  function schedule(s, today = day()) {
    for (const id of Object.keys(s.done)) if (!s.review[id]) s.review[id] = { stage: 0, due: addDays(today, GAPS[0]) };
  }
  const due = (s, today = day()) => Object.keys(s.review).filter(id => s.done[id] && s.review[id].due && s.review[id].due <= today)
    .sort((a, b) => s.review[a].due.localeCompare(s.review[b].due));
  const active = (s, today) => { s.days[today] = (s.days[today] || 0) + 1; };
  const dayBefore = s => { const [y, m, d] = s.split('-').map(Number); return day(new Date(y, m - 1, d - 1)); };

  // level n starts at 50·n·(n-1) XP: 0, 100, 300, 600, 1000…
  function rank(xp) {
    const n = Math.floor((1 + Math.sqrt(1 + xp / 12.5)) / 2);
    const from = 50 * n * (n - 1), to = 50 * n * (n + 1);
    return { n, title: RANKS[Math.min(RANKS.length - 1, Math.floor((n - 1) / 2))], into: xp - from, need: to - from };
  }
  const streakNow = (s, today = day()) => s.lastDay === today || s.lastDay === dayBefore(today) ? s.streak : 0;

  function unlocked(s, worlds, l) {
    if (s.open || s.done[l.id]) return true;            // open = the player chose to see every level
    if (l.index > 0) return !!s.done[worlds[l.world].levels[l.index - 1].id];
    return l.world === 0 || worlds[l.world - 1].levels.filter(x => s.done[x.id]).length >= 2;
  }

  function addBadges(s, worlds) {
    const all = Object.values(s.done), has = {
      first: all.length >= 1,
      fast: all.filter(d => d.fast).length >= 5,
      pure: all.filter(d => d.pure).length >= 5,
      boss: worlds.some(w => w.levels.some(l => l.boss && s.done[l.id])),
      world: worlds.some(w => w.levels.every(l => s.done[l.id])),
      streak3: s.streak >= 3, streak7: s.streak >= 7,
      oracle: s.combo >= 10
    };
    const got = Object.keys(has).filter(k => has[k] && !s.badges.includes(k));
    s.badges.push(...got);
    return got;
  }

  // call only when every test passed. Only newly earned stars pay XP, so replaying cannot farm.
  // revision: solved again from an empty editor, on or after its due day
  function solve(s, worlds, level, fast, today = day(), revision = false) {
    const old = s.done[level.id] || { solved: false, fast: false, pure: false };
    const now = { solved: true, fast: old.fast || fast, pure: old.pure || !s.hinted[level.id] };
    const newStars = ['solved', 'fast', 'pure'].filter(k => now[k] && !old[k]).length;
    let xp = newStars * BASE[level.diff] / 3, daily = 0;
    if (s.lastDay !== today) { s.streak = s.lastDay === dayBefore(today) ? s.streak + 1 : 1; s.lastDay = today; daily = 30; }
    s.done[level.id] = now;
    let revised = 0;
    const r = s.review[level.id];
    if (!r) s.review[level.id] = { stage: 0, due: addDays(today, GAPS[0]) };
    else if (revision && r.due && r.due <= today) {
      r.stage++; r.due = GAPS[r.stage] ? addDays(today, GAPS[r.stage]) : ''; revised = REVISE_XP;
    }
    active(s, today);
    s.xp += xp + daily + revised;
    return { xp, daily, revised, stars: now, badges: addBadges(s, worlds) };
  }

  // ---------- the mistake notebook: what the failure coach found, newest first ----------
  const MISTAKES = {
    offbyone: ['Off by one', 'Before running, check the first and last turn of each loop by hand.'],
    range: ['Reading past the end', 'Valid positions are 0 to size - 1. Look hard at every i + 1.'],
    endless: ['Loops that never stop', 'For each loop, name the line that moves it towards the end.'],
    neverset: ['Answer never updated', 'Trace the one line that changes the answer. When does it run?'],
    order: ['Right values, wrong order', 'Read what order the question asks for before returning.'],
    length: ['Too many or too few items', 'Check what you skip and what you add twice.'],
    boolean: ['Wrong yes or no', 'Test one input that must pass and one that must fail.'],
    null: ['Using something empty', 'Check for null / None before .next, .left or .val.'],
    zero: ['Dividing by zero', 'Check the divisor first.'],
    recursion: ['Recursion without an end', 'Write the smallest case first and return there.'],
    key: ['Missing map key', 'Check the key exists, or give a default.'],
    crash: ['Other crashes', 'Read the message, then the variables on the last step.'],
    wrong: ['Wrong answer', 'Find the first step whose value differs from your hand run.']
  };
  // running the same broken code again within ten minutes is one mistake, not two
  function mistake(s, m, now = Date.now()) {
    if (!MISTAKES[m.kind]) return false;
    s.mistakes = s.mistakes || [];
    if (s.mistakes.some(x => x.kind === m.kind && x.title === m.title && now - x.at < 600000)) return false;
    s.mistakes = [{ kind: m.kind, id: m.id || '', title: String(m.title).slice(0, 200), at: now }, ...s.mistakes].slice(0, 100);
    return true;
  }
  // most repeated first, each with its latest question
  function habits(s) {
    const by = {};
    for (const m of s.mistakes || []) if (MISTAKES[m.kind]) (by[m.kind] = by[m.kind] || []).push(m);
    return Object.entries(by).map(([kind, list]) => ({ kind, name: MISTAKES[kind][0], tip: MISTAKES[kind][1], count: list.length, last: list.reduce((a, b) => (b.at > a.at ? b : a)) }))
      .sort((a, b) => b.count - a.count || b.last.at - a.last.at);
  }

  // ---------- contest: three problems, thirty minutes, from an empty editor ----------
  const CONTEST_MS = 30 * 60000, POINTS = { Easy: 100, Medium: 200, Hard: 300 };
  // `challenge` = a friend's three problems and the score to beat
  function startContest(s, all, now = Date.now(), random = Math.random, challenge = null) {
    const ids = challenge ? challenge.ids.slice() : [];
    for (const diffs of challenge ? [] : [['Easy'], ['Easy', 'Medium'], ['Medium', 'Hard']]) {
      const pool = all.filter(l => diffs.includes(l.diff) && !ids.includes(l.id));
      ids.push(pool[Math.floor(random() * pool.length)].id);
    }
    s.contest = { start: now, ids, solved: {}, wrong: {}, code: {}, rival: challenge ? challenge.score : null };
    return s.contest;
  }
  // a minute costs 2 points and a wrong submit 10, but a solved problem never drops below 40% of its value
  function points(c, level) {
    const at = c.solved[level.id];
    if (at == null) return 0;
    const full = POINTS[level.diff];
    return Math.max(Math.round(full * .4), full - 2 * Math.floor((at - c.start) / 60000) - 10 * (c.wrong[level.id] || 0));
  }
  function finishContest(s, all, now = Date.now()) {
    const c = s.contest; if (!c) return null;
    const score = c.ids.reduce((a, id) => a + points(c, all.find(l => l.id === id) || { id, diff: 'Easy' }), 0);
    const solved = Object.keys(c.solved).length;
    const last = Math.max(c.start, ...Object.values(c.solved));
    const result = { at: c.start, score, solved, total: c.ids.length, seconds: Math.round(((solved === c.ids.length ? last : Math.min(now, c.start + CONTEST_MS)) - c.start) / 1000), xp: Math.round(score / 5), ids: c.ids, rival: c.rival == null ? null : c.rival };
    s.contests = [result, ...s.contests].slice(0, 20);
    s.xp += result.xp;
    if (solved) active(s, day(new Date(now)));
    s.contest = null;
    return result;
  }
  // the link holds only problem ids and a score: #vs=sum.max.lis.250
  const challengeHash = r => `#vs=${r.ids.join('.')}.${r.score}`;
  function challenge(hash, all) {
    const m = String(hash).match(/^#vs=([a-z]+)\.([a-z]+)\.([a-z]+)\.(\d{1,3})$/);
    if (!m) return null;
    const ids = m.slice(1, 4);
    return new Set(ids).size === 3 && ids.every(id => all.some(l => l.id === id)) && +m[4] <= 600 ? { ids, score: +m[4] } : null;
  }

  // one guess per level at the intended solution's time, worth a little XP
  const GUESS_XP = 10;
  function guessTime(s, level, answer) {
    if (level.id in s.guessed) return 0;
    const right = answer === level.time;
    s.guessed[level.id] = right;
    if (right) s.xp += GUESS_XP;
    return right ? GUESS_XP : 0;
  }

  // where you stumble: wrong submits and opened hints per world, and one level worth doing next
  function report(s, worlds) {
    const rows = worlds.map(w => ({ name: w.name, total: w.levels.length, solved: w.levels.filter(l => s.done[l.id]).length,
      misses: w.levels.reduce((a, l) => a + (s.misses[l.id] || 0), 0),
      hints: w.levels.reduce((a, l) => a + (s.hinted[l.id] ? Math.max(1, s.more[l.id] || 1) : 0), 0) }));
    const trouble = r => r.misses + r.hints;
    const weak = rows.reduce((best, r, i) => trouble(r) > (best < 0 ? 0 : trouble(rows[best])) ? i : best, -1);
    if (weak < 0) return { rows, weak: null, next: null };
    const open = worlds[weak].levels.filter(l => unlocked(s, worlds, l));
    const next = open.find(l => !s.done[l.id]) || open.slice().sort((a, b) => (s.misses[b.id] || 0) - (s.misses[a.id] || 0))[0] || null;
    return { rows, weak: rows[weak], next };
  }

  const stars = d => d ? +!!d.solved + +!!d.fast + +!!d.pure : 0;

  function guess(s, worlds, right) {
    s.combo = right ? s.combo + 1 : 0;
    const xp = right ? Math.min(s.combo, 5) : 0;
    s.xp += xp;
    return { xp, combo: s.combo, badges: addBadges(s, worlds) };
  }

  const api = { mistake, habits, MISTAKES, challengeHash, challenge, guessTime, report, GUESS_XP, fresh, day, addDays, rank, streakNow, unlocked, solve, stars, guess, schedule, due, startContest, points, finishContest, CONTEST_MS, BASE, BADGES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DSAGame = api;
})(this);
