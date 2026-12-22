/* quest.js — the game on top of the workbench: quest map, submit/run all tests, XP, stars, celebration. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const { WORLDS, ALL, starter } = window.DSALevels, G = window.DSAGame, App = window.DSAApp;
  let state = G.fresh(), level = null, busy = false, saveTimer;

  const persist = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => DSAStore.setSettings({ game: state }).catch(() => {}), 250); };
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
    $('map').innerHTML = WORLDS.map((w, wi) => {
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

  function renderLevel() {
    const l = level, d = state.done[l.id], fmt = v => JSON.stringify(v);
    const mark = (ok, text) => `<li>${ok ? '<span class="stars">★</span>' : '☆'} ${text}</li>`;
    $('levelInfo').innerHTML = `<h3>${esc(l.title)}</h3><p><span class="d-${l.diff}">${l.diff}</span> · ${esc(WORLDS[l.world].name)}</p><p>${l.story}</p>` +
      l.tests.slice(0, 2).map(([a, want]) => `<pre>${l.params.map(([n], i) => `${n} = ${esc(fmt(a[i]))}`).join(', ')}\nreturns ${esc(fmt(want))}</pre>`).join('') +
      `<ul>${mark(d, 'Pass every test')}${mark(d && d.fast, `Beat the step budget: ${l.budget.toLocaleString()} steps on the large input`)}${mark(d && d.pure, 'Solve it without the hint')}</ul>` +
      (state.hinted[l.id] ? `<p class="hintbox">${esc(l.hint)}</p>` : `<button id="hintBtn">Show hint${d && d.pure ? '' : ' (costs a star)'}</button>`);
    const h = $('hintBtn'); if (h) h.onclick = () => { state.hinted[l.id] = true; persist(); renderLevel(); };
  }

  async function openLevel(id) {
    const l = ALL.find(x => x.id === id);
    if (!l || !G.unlocked(state, WORLDS, l)) return;
    const saved = state.code[id] || {}, codes = {};
    for (const lang of ['cpp', 'java', 'py']) codes[lang] = saved[lang] || starter(l, lang);
    await App.loadWorkspace({ lang: App.st.lang, entry: l.fn, args: l.tests[0][0].map(v => JSON.stringify(v)).join('\n'), expected: JSON.stringify(l.tests[0][1]), gen: '', sizes: '',
      sols: [{ label: l.title, codes, entry: {} }] });
    App.st.fromLink = false;
    level = l;
    $('freeInfo').classList.add('hidden'); $('submitBtn').classList.remove('hidden'); $('levelInfo').classList.remove('hidden');
    $('t-result').innerHTML = '<p class="hint">Press <b>Submit</b> to earn stars.</p>';
    showTab('t-problem'); showTab('t-case'); showTab('t-run');
    render();
  }
  // something else replaced the workspace (example, fetched problem, share link, saved item)
  function leaveLevel() {
    level = null;
    $('levelInfo').innerHTML = ''; $('freeInfo').classList.remove('hidden'); $('submitBtn').classList.add('hidden');
    render();
  }
  function onEdit() {
    if (!level) return;
    (state.code[level.id] = state.code[level.id] || {})[App.st.lang] = $('editor').value;
    persist();
  }

  // ---------- run all tests / submit ----------
  // every test as { args: literal strings or raw values, expected, text }
  function cases() {
    if (level) return level.tests.map(([args, expected]) => ({ args, expected, shown: args.map(v => JSON.stringify(v)).join('\n') }));
    const ex = App.examples();
    if (ex.length) return ex.map(e => ({ text: e.stdin != null ? e.stdin : e.args.join('\n'), expected: e.expected }));
    return [{ text: $('args').value, expected: $('expected').value.trim() }];
  }

  async function runTests(submit) {
    if (busy) return;
    const btn = submit ? $('submitBtn') : $('testBtn'), label = btn.textContent, lang = App.st.lang, lv = level;
    if (!App.allowRun() || !await App.ensureRunner()) return;
    busy = true; btn.disabled = true; showTab('t-result');
    const out = $('t-result'), rows = [];
    try {
      const sol = App.st.sols[App.st.active];
      await App.refreshEntry();
      const code = sol.codes[lang] || '', entry = lv ? lv.fn : sol.entry[lang];
      if (!entry) throw new Error('No function found in your code.');
      const list = cases();
      for (let i = 0; i < list.length; i++) {
        out.innerHTML = `<p class="hint">Running test ${i + 1} of ${list.length}…</p>`;
        const c = list[i], args = c.args || App.argsFor(c.text, entry, lang);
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
      if (!submit) beep(all ? SOUND.good : SOUND.bad);
      else if (all) win(lv, fast, steps);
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
      rows.map((r, i) => `<button class="case-row ${r.ok ? 'ok' : 'bad'}" data-case="${i}"><b>${r.ok ? '✓' : '✗'} Case ${i + 1}</b><span>${esc(r.shown.replace(/\n/g, ', ').slice(0, 80))} → ${esc(String(r.got).slice(0, 60))}${r.ok || !r.expected ? '' : ' (expected ' + esc(r.expected) + ')'}</span></button>`).join('') +
      '<p class="hint">Click a case to load it and watch it run.</p>';
    out.querySelectorAll('[data-case]').forEach(b => {
      b.onclick = () => {
        const r = rows[+b.dataset.case];
        $('args').value = r.shown; $('expected').value = r.expected;
        showTab('t-run'); $('runBtn').click();
      };
    });
  }

  function win(l, fast, steps) {
    const res = G.solve(state, WORLDS, l, fast);
    persist(); render(); confetti(); beep(SOUND.win);
    const next = ALL[ALL.indexOf(l) + 1], d = document.createElement('div');
    d.className = 'win';
    d.innerHTML = `<div class="win-card" role="dialog" aria-label="Level complete"><h2>${l.boss ? 'Boss defeated!' : 'Level complete!'}</h2><div class="win-stars">${starText(G.stars(res.stars))}</div>
      <p>+${res.xp} XP${res.daily ? ` · +${res.daily} daily bonus` : ''}</p>
      ${res.badges.map(b => `<p>🏅 New badge: <b>${G.BADGES[b][0]}</b></p>`).join('')}
      ${res.stars.fast ? '' : `<p class="hint">Missing star: do it in ${l.budget.toLocaleString()} steps or fewer.</p>`}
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

  document.addEventListener('click', e => { const b = e.target.closest('[data-level]'); if (b) openLevel(b.dataset.level); });
  $('submitBtn').onclick = () => runTests(true);
  $('testBtn').onclick = () => runTests(false);
  $('muteBtn').onclick = () => { state.mute = !state.mute; persist(); render(); };

  window.DSAQuest = { onEdit, leaveLevel, showTab, guessed, openLevel };
  render();
  DSAStore.settings().then(s => { if (s.game) state = Object.assign(G.fresh(), s.game); render(); }).catch(() => {});
})();
