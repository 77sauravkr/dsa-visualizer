/* shrink.js — make a failing input as small as possible, so it can be dry-run by hand.
   It cuts pieces out of the input and keeps a cut only while your code still fails where a reference solution does not.
   shrink(), candidates() and referenceFor() are pure and tested in tests/shrink.test.js. */
(function (root) {
  'use strict';

  const isList = v => Array.isArray(v) || typeof v === 'string';
  // how many times a list of numbers goes down: 0 means sorted, 1 a rotated sorted list
  const descents = a => a.reduce((n, x, i) => n + (i && x < a[i - 1] ? 1 : 0), 0);

  // shorter versions of one value, biggest cuts first. A list never becomes empty: most problems do not allow that.
  function cuts(v) {
    const out = [], n = v.length, without = (from, len) => (typeof v === 'string' ? v.slice(0, from) + v.slice(from + len) : v.slice(0, from).concat(v.slice(from + len)));
    for (let len = Math.floor(n / 2); len >= 1; len = Math.floor(len / 2)) {
      for (let from = 0; from < n && out.length < 60; from += len) if (n - Math.min(len, n - from) >= 1) out.push(without(from, len));
    }
    // a grid can also lose a column
    if (Array.isArray(v) && n && v.every(r => Array.isArray(r) && r.length === v[0].length) && v[0].length > 1 && v[0].length !== 2) {
      for (let c = 0; c < v[0].length && out.length < 90; c++) out.push(v.map(r => r.filter((_, i) => i !== c)));
    }
    return out;
  }

  // a count such as k must still fit the list it counts into
  const counts = (args, next) => args.every((s, i) => args.every((a, j) => !(Number.isInteger(s) && Array.isArray(a) && s >= 1 && s <= a.length) || next[i] <= next[j].length));
  const ordered = (a, b) => !(Array.isArray(a) && a.every(x => typeof x === 'number')) || descents(b) <= descents(a);

  /** every input one step smaller than `args`. scalars: may plain numbers move towards 0? */
  function candidates(args, { scalars = true } = {}) {
    const out = [];
    args.forEach((v, i) => {
      let next = [];
      if (isList(v) && v.length > 1) next = cuts(v);
      else if (scalars && Number.isInteger(v) && Math.abs(v) > 1) next = [Math.trunc(v / 2), v - Math.sign(v)];
      for (const x of next) {
        const cand = args.slice(); cand[i] = x;
        if (ordered(v, x) && counts(args, cand)) out.push(cand);
      }
    });
    return out;
  }

  /** greedy: take the first smaller input that still fails, and start again from it */
  async function shrink(args, fails, { tries = 80, scalars = true, onTry = () => {} } = {}) {
    let best = args, used = 0, found = true;
    const seen = new Set([JSON.stringify(args)]);
    while (found && used < tries) {
      found = false;
      for (const cand of candidates(best, { scalars })) {
        const key = JSON.stringify(cand);
        if (used >= tries) break;
        if (seen.has(key)) continue;
        seen.add(key); used++; onTry(used);
        if (await fails(cand)) { best = cand; found = true; break; }
      }
    }
    return { args: best, tries: used };
  }

  /** the level's own correct Python solution, on top of the same class and signature you were given. null: none. */
  function referenceFor(level, starterOf, refs) {
    const body = refs[level.fn];
    return body ? starterOf(level, 'py').split('\n').slice(0, 2).join('\n') + '\n' + body.split('\n').map(x => '        ' + x).join('\n') + '\n' : null;
  }

  const api = { shrink, candidates, referenceFor };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // ---------- in the page ----------
  const $ = id => document.getElementById(id);

  /** what to compare against: the level's reference, else a second solution you loaded in the same language. null: none. */
  function oracle() {
    const App = root.DSAApp, st = App.st, lang = st.lang, level = root.DSAQuest && root.DSAQuest.current();
    const entry = level ? level.fn : st.sols[st.active].entry[lang];
    if (!entry || entry === 'main') return null;
    if (level) { const code = referenceFor(level, root.DSALevels.starter, root.DSARefs); return code && { lang: 'py', code, entry }; }
    const other = st.sols[1 - st.active], code = other && (other.codes[lang] || '');
    return code && code.trim() && !/paste your second solution/.test(code) ? { lang, code, entry: other.entry[lang] || entry } : null;
  }

  async function run(button) {
    const App = root.DSAApp, ref = oracle(), shown = App.st.run, level = root.DSAQuest.current();
    if (!ref || !shown || !App.allowRun() || !await App.ensureRunner()) return;
    const label = button.textContent, { lang, code, entry } = shown;
    button.disabled = true; button.textContent = 'Checking…';
    const exec = (x, args) => root.DSAHelper.run({ lang: x.lang, code: x.code, entry: x.entry, args, mode: 'count', maxOps: 2e6 });
    const empty = v => v === null || v === undefined || (Array.isArray(v) && !v.length);
    let crashed = null, emptyOk = false, list = false, want;
    // true when your code is still wrong (or still stops) on an input the reference handles
    const fails = async args => {
      if (App.st.run !== shown) throw new Error('stopped');
      const good = await exec(ref, args);
      if (good.error || good.compileError) return false;
      const expected = App.deser(good.result);
      if (!emptyOk && empty(expected)) return false;           // the cut removed the answer itself
      const mine = await exec({ lang, code, entry }, args);
      if (mine.compileError) return false;
      const bad = crashed ? !!mine.error : !mine.error && JSON.stringify(App.deser(mine.result)) !== JSON.stringify(expected);
      if (bad) want = expected;
      return bad;
    };
    try {
      const args = App.argsFor($('args').value, entry, lang);
      const [good, mine] = [await exec(ref, args), await exec({ lang, code, entry }, args)];
      if (good.error || good.compileError) throw new Error('The reference solution cannot run this input.');
      want = App.deser(good.result); emptyOk = empty(want); list = Array.isArray(want); crashed = !!mine.error;
      if (!await fails(args)) return App.toast('Your code agrees with the reference solution on this input. Check the expected output you typed.');
      const res = await shrink(args, fails, { scalars: !list, onTry: n => { button.textContent = `Shrinking… ${n}`; } });
      const before = JSON.stringify(args).length, after = JSON.stringify(res.args).length;
      if (after >= before) return App.toast('This input is already as small as I can make it.');
      $('args').value = res.args.map(v => JSON.stringify(v)).join('\n');
      $('expected').value = JSON.stringify(want);
      App.toast('Smaller failing input found. Running it now.');
      api.replaying = true;            // the same bug again, on less input: not a new mistake
      $('runBtn').click();
    } catch (e) {
      if (e.message !== 'stopped') App.toast('Could not shrink the input: ' + e.message);
    } finally { button.disabled = false; button.textContent = label; }
  }

  root.DSAShrink = Object.assign(api, { oracle, run });
})(typeof window !== 'undefined' ? window : this);
