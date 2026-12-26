/* quest.js — the game on top of the workbench: quest map, submit/run all tests, XP, stars, celebration. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const { WORLDS, ALL, starter } = window.DSALevels, G = window.DSAGame, App = window.DSAApp;
  let state = G.fresh(), level = null, mode = '', busy = false, saveTimer;       // mode: '' normal, 'revise', 'contest'

  const save = () => DSAStore.setSettings({ game: state }).catch(() => {});
  const persist = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { saveTimer = null; save().then(() => { if (window.DSASync) window.DSASync.soon(); if (window.DSARemind) window.DSARemind.soon(); }); }, 250); };
  const byId = id => ALL.find(l => l.id === id);
  const inContest = () => state.contest && Date.now() < state.contest.start + G.CONTEST_MS;
  const clock = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
  const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);

  // ---------- tabs (side / testcase / stage) ----------
  function showTab(id) {
    const btn = document.querySelector(`.ptabs [data-tab="${id}"]`); if (!btn) return;
    btn.parentElement.querySelectorAll('[data-tab]').forEach(b => { b.classList.toggle('on', b === btn); $(b.dataset.tab).classList.toggle('hidden', b !== btn); });
  }
  document.querySelectorAll('.ptabs [data-tab]').forEach(b => { b.onclick = () => showTab(b.dataset.tab); });

  // ---------- sound ----------
  let audio;
  function beep(notes) {
    if (state.mute) return;
    try {
      audio = audio || new AudioContext();
      notes.forEach((f, i) => {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .09;
        o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .16);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .17);
      });
    } catch (e) { /* no audio */ }
  }
  const SOUND = { win: [523, 659, 784, 1047], good: [660, 880], bad: [220, 165] };
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < 90; i++) {
      const c = document.createElement('i'); c.className = 'confetti';
      c.style.cssText = `left:${Math.random() * 100}vw;background:hsl(${Math.random() * 360} 90% 60%);animation-duration:${1.6 + Math.random() * 1.6}s;animation-delay:${Math.random() * .4}s`;
      document.body.append(c); setTimeout(() => c.remove(), 3800);
    }
  }

  // ---------- heads-up display + map ----------
  function render() {
    const r = G.rank(state.xp), today = G.day(), streak = G.streakNow(state, today);
    $('hudStreak').textContent = streak; $('hudStreak').classList.toggle('cold', state.lastDay !== today);
    $('hudRank').textContent = `${r.title} · Lv ${r.n}`;
    $('hudBar').style.width = (r.into / r.need * 100) + '%';
    $('hudXp').textContent = `${state.xp} XP`;
    $('muteBtn').textContent = state.mute ? '🔇' : '♪';
    const done = state.lastDay === today, next = ALL.find(l => !state.done[l.id] && G.unlocked(state, WORLDS, l));
    $('daily').className = 'daily' + (done ? ' done' : '');
    $('daily').innerHTML = done ? `<b>Daily quest complete ✓</b><br>Streak: ${streak} day${streak === 1 ? '' : 's'}. Come back tomorrow to keep it.`
      : `<b>Daily quest: solve 1 level</b> (+30 XP)<br>${next ? `Next up: <button class="linklike" data-level="${next.id}">${esc(next.title)}</button>` : 'Replay any level for missing stars.'}`;
    renderExtras(today);
    if (window.DSACases) window.DSACases.render();
    $('map').innerHTML = `<div class="openall"><span>${ALL.filter(l => state.done[l.id]).length} / ${ALL.length} levels solved</span><button data-openall aria-pressed="${!!state.open}">${state.open ? '🔒 Unlock in order' : '🔓 Open all levels'}</button></div>` + WORLDS.map((w, wi) => {
      const got = w.levels.reduce((a, l) => a + G.stars(state.done[l.id]), 0);
      return `<div class="world"><div class="world-h">${wi + 1}. ${esc(w.name)}<span>${got} / ${w.levels.length * 3} ★</span></div>` + w.levels.map(l => {
        const open = G.unlocked(state, WORLDS, l), d = state.done[l.id];
        return `<button class="lvl${d ? ' solved' : ''}${level === l ? ' cur' : ''}" data-level="${l.id}" ${open ? '' : 'disabled title="Solve the level before this one"'}>
          <span class="dot">${d ? '✓' : open ? (l.boss ? '♛' : l.index + 1) : '🔒'}</span><span class="nm">${esc(l.title)}</span>
          ${d ? `<span class="stars">${starText(G.stars(d))}</span>` : `<span class="d-${l.diff}">${l.diff}</span>`}</button>`;
      }).join('') + '</div>';
    }).join('');
    $('badges').innerHTML = Object.entries(G.BADGES).map(([k, [name, how]]) => `<div class="badge${state.badges.includes(k) ? ' got' : ''}"><b>${name}</b>${how}</div>`).join('');
    if (level) renderLevel();
  }

  // revision reminders, the contest card and the activity map
  function renderExtras(today) {
    const dueIds = G.due(state, today).filter(byId);
    $('revise').classList.toggle('hidden', !dueIds.length);
    $('revise').innerHTML = `<b>Revision due (${dueIds.length})</b><p class="hint">Solve it again from an empty editor, +20 XP.</p>` +
      dueIds.slice(0, 5).map(id => `<button data-revise="${id}">${esc(byId(id).title)}</button>`).join('');
    // tell the home-screen icon too, where the phone supports it
    try { if (navigator.setAppBadge) (dueIds.length ? navigator.setAppBadge(dueIds.length) : navigator.clearAppBadge()).catch(() => {}); } catch (e) { /* not allowed here */ }

    const c = state.contest;
    if (c) {
      $('contest').innerHTML = `<b>Contest running</b> <span class="contest-clock" id="contestLeft"></span>` + c.ids.map(id => {
        const l = byId(id), ok = c.solved[id] != null;
        return `<button class="lvl${ok ? ' solved' : ''}${level === l && mode === 'contest' ? ' cur' : ''}" data-contest="${id}"><span class="dot">${ok ? '✓' : '•'}</span><span class="nm">${esc(l.title)}</span><span class="d-${l.diff}">${l.diff}</span></button>`;
      }).join('') + '<button id="contestEnd">Finish now</button>';
      $('contestEnd').onclick = () => { if (window.confirm('Finish the contest now?')) endContest(); };
    } else {
      const best = state.contests.reduce((m, r) => Math.max(m, r.score), 0), last = state.contests[0];
      $('contest').innerHTML = `<b>Contest</b><p class="hint">3 problems, 30 minutes, empty editor, no hints.${last ? ` Best ${best}, last ${last.score} (${last.solved}/${last.total}).` : ''}</p><button id="contestStart">Start contest</button>` +
        (last && last.ids && last.ids.length === 3 ? '<button id="contestShare">Challenge a friend</button>' : '');
      if ($('contestShare')) $('contestShare').onclick = () => share(last);
      $('contestStart').onclick = () => beginContest(null);
    }

    const rep = G.report(state, WORLDS);
    $('report').innerHTML = !rep.weak ? '<p class="hint">Solve a few levels. Wrong submits and hints will show which topic needs practice.</p>'
      : `<p>Practise <b>${esc(rep.weak.name)}</b>: ${rep.weak.misses} wrong submit${rep.weak.misses === 1 ? '' : 's'}, ${rep.weak.hints} hint${rep.weak.hints === 1 ? '' : 's'}.` +
        (rep.next ? ` <button class="linklike" data-level="${rep.next.id}">${esc(rep.next.title)}</button>` : '') + '</p>' +
        rep.rows.filter(r => r.solved || r.misses || r.hints).map(r => `<div class="rep"><span>${esc(r.name)}</span><span class="meter"><i style="width:${r.solved / r.total * 100}%"></i></span><small>${r.solved}/${r.total} · ${r.misses} ✗ · ${r.hints} hint</small></div>`).join('');

    const habits = G.habits(state);
    $('mistakes').innerHTML = !habits.length ? '<p class="hint">When a run fails, what went wrong is noted here, so you can see what you repeat.</p>'
      : habits.slice(0, 4).map(h => `<div class="habit"><b>${esc(h.name)}</b><span class="habit-n">${h.count}×</span><small>${esc(h.tip)}</small>` +
        (byId(h.last.id) ? `<button class="linklike" data-level="${esc(h.last.id)}">${esc(h.last.title)}</button>` : `<small>${esc(h.last.title)}</small>`) + '</div>').join('') +
        '<button data-clearmistakes>Clear notebook</button>';

    // the last 12 weeks, one square a day, oldest first, ending on today
    const start = G.addDays(today, -(7 * 11 + new Date().getDay()));
    let cells = '';
    for (let d = start; d <= today; d = G.addDays(d, 1)) { const n = state.days[d] || 0; cells += `<i class="h${Math.min(3, n)}" title="${d}: ${n} solved"></i>`; }
    $('activity').innerHTML = cells;
  }

  function beginContest(challenge) {
    G.startContest(state, ALL, Date.now(), Math.random, challenge); persist(); render(); tick();
    openLevel(state.contest.ids[0], 'contest');
  }
  function share(r) {
    const url = location.origin + location.pathname + G.challengeHash(r), text = `I scored ${r.score} in DSA Quest. Same 3 problems, 30 minutes: can you beat it?`;
    const copy = () => navigator.clipboard.writeText(url).then(() => App.toast('Challenge link copied')).catch(() => window.prompt('Copy this link', url));
    if (navigator.share) navigator.share({ text, url }).catch(e => { if (e.name !== 'AbortError') copy(); });
    else copy();
  }
  // a friend's link: ask, then run the same three problems
  function fromChallenge() {
    const c = G.challenge(location.hash, ALL);
    if (!c) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (state.contest) return App.toast('Finish the contest you are in first, then open the link again.');
    if (window.confirm(`A friend scored ${c.score}. Start the same 3 problems now? You have 30 minutes.`)) beginContest(c);
  }

  function endContest() {
    const r = G.finishContest(state, ALL);
    if (!r) return;
    clearInterval(tickTimer); tickTimer = null; $('contestChip').classList.add('hidden');
    mode = ''; leaveLevel(); persist(); render(); showTab('t-quest');
    if (window.DSAMobile) window.DSAMobile.show('side');
    if (r.solved) { confetti(); beep(SOUND.win); }
    const d = document.createElement('div');
    d.className = 'win';
    d.innerHTML = `<div class="win-card" role="dialog" aria-label="Contest over"><h2>${r.rival == null ? 'Contest over' : r.score > r.rival ? 'You win!' : r.score === r.rival ? 'A draw' : 'Your friend wins'}</h2>${r.rival == null ? '' : `<p>Friend: ${r.rival}</p>`}<div class="win-stars">${r.score}</div><p>${r.solved}/${r.total} solved in ${clock(r.seconds * 1000)} · +${r.xp} XP</p><div class="row"><button data-w="share">Challenge a friend</button><button class="primary" data-w="stay">OK</button></div></div>`;
    d.onclick = e => { if (e.target.dataset.w === 'share') share(r); if (e.target.dataset.w || e.target === d) d.remove(); };
    document.body.append(d);
  }
  let tickTimer;
  function tick() {
    const run = () => {
      if (!state.contest) return;
      const left = state.contest.start + G.CONTEST_MS - Date.now();
      if (left <= 0) { if (!busy) endContest(); return; }        // a submit that is still running is counted first
      $('contestChip').classList.remove('hidden'); $('contestChip').textContent = '⏱ ' + clock(left);
      const e = $('contestLeft'); if (e) e.textContent = clock(left) + ' left';
    };
    clearInterval(tickTimer); tickTimer = setInterval(run, 1000); run();
  }

  function renderLevel() {
    const l = level, d = state.done[l.id], fmt = v => JSON.stringify(v);
    const mark = (ok, text) => `<li>${ok ? '<span class="stars">★</span>' : '☆'} ${text}</li>`;
    $('levelInfo').innerHTML = `<h3>${esc(l.title)}</h3><p><span class="d-${l.diff}">${l.diff}</span> · ${esc(WORLDS[l.world].name)}</p><p>${l.story}</p>` +
      l.tests.slice(0, 2).map(([a, want]) => `<pre>${l.params.map(([n], i) => `${n} = ${esc(fmt(a[i]))}`).join(', ')}\nreturns ${esc(fmt(want))}</pre>`).join('') +
      (mode === 'contest' ? '<p class="hintbox">Contest problem: no hints. Submit when ready.</p>' : mode === 'revise' ? '<p class="hintbox">Revision: solve it again from memory.</p>' : '') +
      `<ul>${mark(d, 'Pass every test')}${mark(d && d.fast, `Beat the step budget: ${l.budget.toLocaleString()} steps on the large input`)}${mark(d && d.pure, 'Solve it without the hint')}</ul>` +
      (mode === 'contest' ? '' : hints(l, d) + quiz(l)) +
      (mode !== 'contest' && window.DSARaceData.forLevel(l) ? `<p><button data-race="${window.DSARaceData.forLevel(l)}">⚖️ ${d ? 'Is this the best way? Compare' : 'Compare data structures (shows solutions)'}</button></p>` : '');
    const h = $('hintBtn'); if (h) h.onclick = () => {
      if (state.hinted[l.id]) state.more[l.id] = Math.max(1, state.more[l.id] || 1) + 1; else state.hinted[l.id] = true;
      persist(); render();
    };
    $('levelInfo').querySelectorAll('[data-time]').forEach(b => {
      b.onclick = () => { const xp = G.guessTime(state, l, b.dataset.time); persist(); render(); beep(xp ? SOUND.good : SOUND.bad); };
    });
  }

  // three steps: the idea, the approach, an outline. Only the first one costs a star.
  function hints(l, d) {
    const shown = state.hinted[l.id] ? Math.max(1, state.more[l.id] || 1) : 0;
    return [l.hint, l.approach, l.outline].slice(0, shown).map((t, i) => i === 2 ? `<pre class="hintbox">${esc(t)}</pre>` : `<p class="hintbox">${esc(t)}</p>`).join('') +
      (shown === 3 ? '' : `<button id="hintBtn">${['Show hint' + (d && d.pure ? '' : ' (costs a star)'), 'Show the approach', 'Show an outline'][shown]}</button>`);
  }
  function quiz(l) {
    if (l.id in state.guessed) return `<p class="hint">${state.guessed[l.id] ? `✓ You guessed it: ${esc(l.time)}.` : `The intended solution is ${esc(l.time)}.`}</p>`;
    return `<div class="quiz"><b>Guess first:</b> what time should a good solution take? (+${G.GUESS_XP} XP, one try)<div>${l.times.map(t => `<button data-time="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>`;
  }

  async function openLevel(id, as = '') {
    const l = byId(id);
    if (as === 'contest' && !(inContest() && state.contest.ids.includes(id))) return;
    if (!l || (as !== 'contest' && as !== 'city' && !G.unlocked(state, WORLDS, l))) return;          // DSA City may open any level
    // revision and contest start from an empty editor and leave your level draft alone
    const saved = (as === 'contest' ? state.contest.code[id] : as === 'revise' ? null : state.code[id]) || {}, codes = {};
    for (const lang of ['cpp', 'java', 'py']) codes[lang] = saved[lang] || starter(l, lang);
    await App.loadWorkspace({ lang: App.st.lang, entry: l.fn, args: l.tests[0][0].map(v => JSON.stringify(v)).join('\n'), expected: JSON.stringify(l.tests[0][1]), gen: '', sizes: '',
      sols: [{ label: l.title, codes, entry: {} }] });
    App.st.fromLink = false;
    level = l; mode = as;
    $('freeInfo').classList.add('hidden'); $('submitBtn').classList.remove('hidden'); $('levelInfo').classList.remove('hidden');
    $('t-result').innerHTML = '<p class="hint">Press <b>Submit</b> to earn stars.</p>';
    showTab('t-problem'); showTab('t-case'); showTab('t-run');
    if (window.DSAMobile) window.DSAMobile.show('side');
    render();
  }
  // something else replaced the workspace (example, fetched problem, share link, saved item)
  function leaveLevel() {
    level = null; mode = '';
    $('levelInfo').innerHTML = ''; $('freeInfo').classList.remove('hidden'); $('submitBtn').classList.add('hidden');
    render();
  }
  function onEdit() {
    if (!level || mode === 'revise') return;
    const text = $('editor').value, lang = App.st.lang;
    if (mode === 'contest') { if (state.contest) (state.contest.code[level.id] = state.contest.code[level.id] || {})[lang] = text; }
    else {
      (state.code[level.id] = state.code[level.id] || {})[lang] = text;
      (state.codeAt[level.id] = state.codeAt[level.id] || {})[lang] = Date.now();
    }
    persist();
  }

  // ---------- run all tests / submit ----------
  // the tests that came with the question, as text for the input box
  function builtIn() {
    if (level) return level.tests.map(([args, want]) => ({ input: args.map(v => JSON.stringify(v)).join('\n'), expected: JSON.stringify(want) }));
    return App.examples().map(e => ({ input: e.stdin != null ? e.stdin : e.args.join('\n'), expected: e.expected || '' }));
  }
  // every test to run: { args: raw values } or { text: as typed }, expected. Your own cases carry `mine` (their id).
  function cases(submit) {
    const mine = submit ? [] : window.DSACases.mine().map(c => ({ text: c.input, expected: c.expected, mine: c.id }));
    if (level) return level.tests.map(([args, expected]) => ({ args, expected, shown: args.map(v => JSON.stringify(v)).join('\n') })).concat(mine);
    const built = builtIn();
    if (built.length) return built.map(e => ({ text: e.input, expected: e.expected })).concat(mine);
    // a question without tests: what is in the box counts, unless it is one of yours already
    const text = $('args').value;
    return (mine.some(c => c.text === text) ? [] : [{ text, expected: $('expected').value.trim() }]).concat(mine);
  }

  // one of your own cases. Whatever is wrong with it becomes its result: it never stops the other tests.
  async function runMine(c, { lv, as, lang, code, entry }) {
    const row = { mine: c.mine, shown: c.text, expected: c.expected, known: !!c.expected, ok: false, got: '' };
    try {
      let args = App.argsFor(c.text, entry, lang);
      if (lv) {
        args = args.map((v, i) => (typeof v === 'number' && (lv.params[i] || [])[1] === 'str' ? String(v) : v));
        const bad = window.DSACases.problem(lv, args);
        if (bad) return Object.assign(row, { got: bad, invalid: true });
      }
      const r = await DSAHelper.run({ lang, code, entry, args, mode: 'count' });
      if (r.compileError) throw new Error(r.compileError.message);
      row.got = r.error ? r.error.message : JSON.stringify(App.deser(r.result));
      const ref = lv && as !== 'contest' && window.DSAShrink.oracle();
      if (ref) {
        // the level's correct solution fills in a missing answer, and checks the one you typed
        const good = await DSAHelper.run({ lang: ref.lang, code: ref.code, entry: ref.entry, args, mode: 'count' }).catch(() => null);
        const right = good && !good.error && !good.compileError ? JSON.stringify(App.deser(good.result)) : null;
        if (right != null && !c.expected) { row.expected = right; row.known = true; row.worked = true; }
        else if (right != null && !App.matches(good.result, c.expected)) row.doubt = right;
      }
      row.ok = !r.error && (!row.expected || (row.worked ? row.got === row.expected : App.matches(r.result, row.expected)));
    } catch (e) { row.got = e.message; row.invalid = true; }
    return row;
  }

  async function runTests(submit) {
    if (busy) return;
    const btn = submit ? $('submitBtn') : $('testBtn'), label = btn.textContent, lang = App.st.lang, lv = level, as = mode, began = Date.now();
    if (!App.allowRun() || !await App.ensureRunner()) return;
    busy = true; btn.disabled = true; showTab('t-result');
    if (window.DSAMobile) window.DSAMobile.show('tests');
    const out = $('t-result'), rows = [];
    try {
      const sol = App.st.sols[App.st.active];
      await App.refreshEntry();
      const code = sol.codes[lang] || '', entry = lv ? lv.fn : sol.entry[lang];
      if (!entry) throw new Error('No function found in your code.');
      const list = cases(submit);
      for (let i = 0; i < list.length; i++) {
        out.innerHTML = `<p class="hint">Running test ${i + 1} of ${list.length}…</p>`;
        const c = list[i];
        if (c.mine) { rows.push(await runMine(c, { lv, as, lang, code, entry })); continue; }
        const args = c.args || App.argsFor(c.text, entry, lang);
        const r = await DSAHelper.run({ lang, code, entry, args, mode: 'count' });
        if (r.compileError) throw new Error('Compile error: ' + r.compileError.message);
        const want = lv ? c.expected : String(c.expected || '');
        const ok = !r.error && (lv ? JSON.stringify(App.deser(r.result)) === JSON.stringify(want) : !want || App.matches(r.result, want));
        rows.push({ ok, known: lv || !!want, shown: c.shown || c.text, expected: lv ? JSON.stringify(want) : want, got: r.error ? r.error.message : JSON.stringify(App.deser(r.result)) });
      }
      const passed = rows.filter(r => r.ok).length, all = passed === rows.length;
      let fast = false, steps = null;
      if (submit && lv && all) {
        out.innerHTML = '<p class="hint">All tests pass. Now the speed check on a large input…</p>';
        const big = await DSAHelper.run({ lang, code, entry, args: lv.big(), mode: 'count', maxOps: lv.budget * 50 });
        steps = big.stats && big.stats.steps;
        fast = !big.error && steps <= lv.budget;
      }
      showResults(rows, passed, submit && lv && all ? { steps, fast, budget: lv.budget } : null);
      if (submit && lv && !all) { state.misses[lv.id] = (state.misses[lv.id] || 0) + 1; persist(); render(); }
      // keep it. A failure to save must not hide the result, only say so.
      const q = lv ? { id: 'level:' + lv.id, title: lv.title, difficulty: lv.diff, statement: lv.story } : App.st.question || { id: 'custom:' + entry, title: entry };
      // your own cases never decide whether a solution counts as accepted, unless there is nothing else
      const official = rows.some(r => !r.mine) ? rows.filter(r => !r.mine) : rows, known = official.every(r => r.known), right = official.every(r => r.ok);
      DSALibrary.record(q, { lang, code, input: lv ? list[0].shown : $('args').value, expected: lv ? JSON.stringify(list[0].expected) : $('expected').value,
        accepted: right && known, passed: official.filter(r => r.ok).length, total: official.length, steps })
        .then(() => { if (window.DSASync) window.DSASync.soon(); })
        .catch(() => App.toast('Could not save this solution: browser storage may be full.'));
      if (!submit) beep(all ? SOUND.good : SOUND.bad);
      else if (lv && as === 'contest') contestResult(lv, all, began);
      else if (all) win(lv, fast, steps, as);
      else beep(SOUND.bad);
    } catch (e) {
      out.innerHTML = `<p class="verdict-h bad">Could not run</p><pre>${esc(e.message)}</pre>`;
      beep(SOUND.bad);
    } finally { busy = false; btn.disabled = false; btn.textContent = label; }
  }

  function showResults(rows, passed, speed) {
    const out = $('t-result'), all = passed === rows.length, known = rows.some(r => r.known);
    out.innerHTML = `<p class="verdict-h ${all ? 'ok' : 'bad'}">${all ? (known ? 'Accepted' : 'Ran fine (no expected output to compare)') : 'Wrong answer'} · ${passed}/${rows.length}</p>` +
      (speed ? `<p class="${speed.fast ? 'okline' : 'warn'}">Large input: ${speed.fast ? `${speed.steps.toLocaleString()} steps, within the budget of ${speed.budget.toLocaleString()} ✓` : `over the budget of ${speed.budget.toLocaleString()} steps. Find a faster idea for the second star.`}</p>` : '') +
      rows.map((r, i) => `<button class="case-row ${r.ok ? 'ok' : 'bad'}" data-case="${i}"><b>${r.ok ? '✓' : '✗'} ${r.mine ? 'Mine ' + (rows.slice(0, i + 1).filter(x => x.mine).length) : 'Case ' + (i + 1)}</b><span>${esc(r.shown.replace(/\n/g, ', ').slice(0, 80))} → ${r.invalid ? 'could not run' : esc(String(r.got).slice(0, 60))}${r.ok || r.invalid || !r.expected ? '' : ' (expected ' + esc(r.expected) + ')'}</span></button>` + (r.doubt ? `<p class="case-note">You expect ${esc(r.expected)} here, but the correct solution returns ${esc(r.doubt)}. Check your expected answer.</p>` : '') +
        (r.invalid ? `<p class="case-note">${esc(r.got)}</p>` : '')).join('') +
      '<p class="hint">Click a case to load it and watch it run. <button class="linklike" data-addcase>Add your own test case</button></p>';
    out.querySelectorAll('[data-case]').forEach(b => {
      b.onclick = () => {
        const r = rows[+b.dataset.case];
        if (r.mine) window.DSACases.pick(r.mine, r.worked ? r.expected : null);
        else { $('args').value = r.shown; $('expected').value = r.expected; }
        if (r.invalid) { showTab('t-case'); return; }
        showTab('t-run'); $('runBtn').click();
      };
    });
  }

  // counted if it was submitted before time ran out
  function contestResult(l, passed, submittedAt) {
    const c = state.contest;
    if (!c || !c.ids.includes(l.id) || submittedAt > c.start + G.CONTEST_MS || c.solved[l.id] != null) return;
    if (passed) { c.solved[l.id] = submittedAt; App.toast(`Solved: +${G.points(c, l)} points`); beep(SOUND.good); }
    else { c.wrong[l.id] = (c.wrong[l.id] || 0) + 1; beep(SOUND.bad); }
    persist(); render();
    if (c.ids.every(id => c.solved[id] != null)) endContest();
  }

  function win(l, fast, steps, as) {
    const res = G.solve(state, WORLDS, l, fast, G.day(), as === 'revise');
    persist(); render(); confetti(); beep(SOUND.win);
    const next = ALL[ALL.indexOf(l) + 1], d = document.createElement('div');
    d.className = 'win';
    d.innerHTML = `<div class="win-card" role="dialog" aria-label="Level complete"><h2>${l.boss ? 'Boss defeated!' : 'Level complete!'}</h2><div class="win-stars">${starText(G.stars(res.stars))}</div>
      <p>+${res.xp} XP${res.daily ? ` · +${res.daily} daily bonus` : ''}${res.revised ? ` · +${res.revised} revision` : ''}</p>
      ${res.badges.map(b => `<p>🏅 New badge: <b>${G.BADGES[b][0]}</b></p>`).join('')}
      ${res.stars.fast ? '' : `<p class="hint">Missing star: do it in ${l.budget.toLocaleString()} steps or fewer.</p>`}
      ${window.DSARaceData.forLevel(l) ? `<button data-w="race" data-race="${window.DSARaceData.forLevel(l)}">⚖️ Is this the best way? Compare</button>` : ''}
      <div class="row"><button data-w="stay">Stay</button>${next && G.unlocked(state, WORLDS, next) ? '<button class="primary" data-w="next">Next level →</button>' : ''}</div></div>`;
    d.onclick = e => {
      const w = e.target.dataset.w;
      if (w || e.target === d) d.remove();
      if (w === 'next') openLevel(next.id);
    };
    document.body.append(d);
    d.querySelector('button:last-child').focus();
  }

  function guessed(right) {
    const res = G.guess(state, WORLDS, right);
    persist(); render(); beep(right ? SOUND.good : SOUND.bad);
    res.badges.forEach(b => App.toast('New badge: ' + G.BADGES[b][0]));
    return res;
  }

  document.addEventListener('click', e => {
    if (e.target.closest('[data-clearmistakes]')) { if (window.confirm('Clear the mistake notebook?')) { state.mistakes = []; state.clearedAt = Date.now(); persist(); render(); } return; }
    if (e.target.closest('[data-openall]')) { state.open = !state.open; persist(); render(); return; }
    const b = e.target.closest('[data-level],[data-revise],[data-contest]'); if (!b) return;
    if (b.dataset.revise) openLevel(b.dataset.revise, 'revise');
    else if (b.dataset.contest) openLevel(b.dataset.contest, 'contest');
    else openLevel(b.dataset.level);
  });
  // Ctrl/Cmd+Enter runs the tests, with Shift it submits
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault(); runTests(e.shiftKey && !!level);
  });
  $('submitBtn').onclick = () => runTests(true);
  $('testBtn').onclick = () => runTests(false);
  $('muteBtn').onclick = () => { state.mute = !state.mute; persist(); render(); };

  // write a pending change now (sync reads the stored copy)
  async function flush() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; await save(); } }
  // the stored game changed underneath us (sync brought in another device's work)
  async function reload() {
    const s = await DSAStore.settings(); if (!s.game) return;
    const mem = state, next = Object.assign(G.fresh(), s.game), lang = App.st.lang;
    let typed = false;                                    // drafts typed while the sync ran stay
    for (const [id, at] of Object.entries(mem.codeAt)) for (const l of Object.keys(at)) if (at[l] > ((next.codeAt[id] || {})[l] || 0)) {
      (next.code[id] = next.code[id] || {})[l] = mem.code[id][l]; (next.codeAt[id] = next.codeAt[id] || {})[l] = at[l]; typed = true;
    }
    state = next; G.schedule(state);
    if (level && !mode) {
      const before = (mem.code[level.id] || {})[lang], now = (state.code[level.id] || {})[lang];
      if (now && now !== before && $('editor').value === (before || starter(level, lang))) { $('editor').value = now; App.setCode(lang, now); }
    }
    const kept = window.DSACases.merge(mem.cases, state.cases);         // a case typed while the sync ran stays too
    if (JSON.stringify(kept) !== JSON.stringify(state.cases)) typed = true;
    state.cases = kept;
    if (typed) persist();
    render(); if (state.contest) tick();
  }

  function mistake(m) { if (G.mistake(state, m)) { persist(); render(); } }

  window.DSAQuest = { cases: () => state.cases, setCases: list => { state.cases = list; persist(); }, builtIn, contest: () => mode === 'contest', mistake, current: () => level, onEdit, leaveLevel, showTab, guessed, openLevel, flush, reload };
  render();
  DSAStore.settings().then(s => {
    if (s.game) state = Object.assign(G.fresh(), s.game);
    G.schedule(state); render();
    if (state.contest) tick();                            // a reload does not stop the clock
    fromChallenge();
  }).catch(() => {});
  addEventListener('hashchange', fromChallenge);
})();
