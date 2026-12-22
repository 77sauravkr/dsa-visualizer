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
  const fresh = () => ({ xp: 0, done: {}, hinted: {}, streak: 0, lastDay: '', badges: [], combo: 0, mute: false, code: {} });
  const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayBefore = s => { const [y, m, d] = s.split('-').map(Number); return day(new Date(y, m - 1, d - 1)); };

  // level n starts at 50·n·(n-1) XP: 0, 100, 300, 600, 1000…
  function rank(xp) {
    const n = Math.floor((1 + Math.sqrt(1 + xp / 12.5)) / 2);
    const from = 50 * n * (n - 1), to = 50 * n * (n + 1);
    return { n, title: RANKS[Math.min(RANKS.length - 1, Math.floor((n - 1) / 2))], into: xp - from, need: to - from };
  }
  const streakNow = (s, today = day()) => s.lastDay === today || s.lastDay === dayBefore(today) ? s.streak : 0;

  function unlocked(s, worlds, l) {
    if (s.done[l.id]) return true;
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
  function solve(s, worlds, level, fast, today = day()) {
    const old = s.done[level.id] || { solved: false, fast: false, pure: false };
    const now = { solved: true, fast: old.fast || fast, pure: old.pure || !s.hinted[level.id] };
    const newStars = ['solved', 'fast', 'pure'].filter(k => now[k] && !old[k]).length;
    let xp = newStars * BASE[level.diff] / 3, daily = 0;
    if (s.lastDay !== today) { s.streak = s.lastDay === dayBefore(today) ? s.streak + 1 : 1; s.lastDay = today; daily = 30; }
    s.done[level.id] = now;
    s.xp += xp + daily;
    return { xp, daily, stars: now, badges: addBadges(s, worlds) };
  }
  const stars = d => d ? +!!d.solved + +!!d.fast + +!!d.pure : 0;

  function guess(s, worlds, right) {
    s.combo = right ? s.combo + 1 : 0;
    const xp = right ? Math.min(s.combo, 5) : 0;
    s.xp += xp;
    return { xp, combo: s.combo, badges: addBadges(s, worlds) };
  }

  const api = { fresh, day, rank, streakNow, unlocked, solve, stars, guess, BADGES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DSAGame = api;
})(this);
