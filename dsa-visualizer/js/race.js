/* race.js — the comparison screen. Any element with data-race="id" opens it (race ids are in race-data.js). */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const D = window.DSARaceData;
  const num = c => (c.capped ? `over ${D.CAP.toLocaleString()}` : c.ops.toLocaleString());
  let race, res, at = 0, max = 0, timer = null;

  function stop() { clearInterval(timer); timer = null; $('racePlay').textContent = '▶ Play'; }

  function draw() {
    const cards = $('raceLanes').children;
    race.lanes.forEach((l, i) => {
      const run = res.demo[i], n = run.frames.length, f = run.frames[Math.min(at, n) - 1], done = at >= n, card = cards[i];
      card.querySelector('.race-n').textContent = `${Math.min(at, n)} step${Math.min(at, n) === 1 ? '' : 's'}`;
      card.querySelector('.race-note').textContent = done ? `Done: ${JSON.stringify(run.answer)}${res.wrong[i] ? ' ✗ wrong answer' : ' ✓'}` : f ? f.note : 'Ready';
      card.classList.toggle('done', done && !res.wrong[i]);
      card.classList.toggle('wrong', done && res.wrong[i]);
      card.classList.toggle('atbad', !!(f && f.bad));
      card.querySelector('.race-rows').innerHTML = f ? f.rows.map(r => `<div class="race-row"><span>${esc(r.label)}</span><div>${r.cells.map(c => `<i class="${c.c}">${esc(c.v)}</i>`).join('') || '<em>empty</em>'}</div></div>`).join('') : '';
    });
    $('raceScrub').value = at;
  }

  function mine() {
    const l = window.DSAQuest && window.DSAQuest.current(), py = window.DSAApp.st.lang === 'py';
    if (!race.level) return '';
    if (!l || l.id !== race.level) return `<p class="hint">To race your own code, open the level first. <button data-racelevel="${race.level}">Open the level</button></p>`;
    if (!py) return '<p class="hint">Switch the language to Python to race your own code against these.</p>';
    return `<p class="hint">Race your code: ${race.lanes.map((x, i) => (x.py ? `<button data-mine="${i}">vs ${esc(x.name)}</button>` : '')).join(' ')}</p>`;
  }

  function verdict() {
    const big = res.table[res.table.length - 1], w = res.winner, win = big.cells[w];
    const others = race.lanes.map((l, i) => {
      if (i === w) return '';
      if (res.wrong[i]) return `<li><b>${esc(l.name)}</b>: gives a wrong answer here, so its speed does not matter.</li>`;
      const c = big.cells[i], x = c.ops / win.ops;
      return `<li><b>${esc(l.name)}</b>: ${x >= 1.5 ? `${c.capped ? 'more than ' : ''}${Math.round(x).toLocaleString()}× more work` : 'about the same work'}${c.mem < win.mem ? ', but less memory' : c.mem > win.mem ? ' and more memory' : ''}.</li>`;
    }).join('');
    return `<h3>Best here: ${esc(race.lanes[w].name)} (${esc(race.lanes[w].uses)})</h3>` +
      `<p>${num(win)} steps at size ${big.n.toLocaleString()}, using ${win.mem.toLocaleString()} extra cells of memory.</p><ul>${others}</ul><p><b>When would you pick something else?</b> ${esc(race.when)}</p>`;
  }

  // for an approach that fails: why, and a jump to the step where the mistake happens
  function whyBox(i) {
    if (!res.wrong[i]) return '';
    const k = res.demo[i].frames.findIndex(x => x.bad);
    return `<div class="race-why"><b>✗ Fails here.</b> ${esc(race.lanes[i].why || 'It gives a different answer from the others.')}` +
      (k < 0 ? '' : `<br><button data-bad="${k + 1}">Show where (step ${k + 1})</button>`) + '</div>';
  }

  function render() {
    stop(); at = 0; max = Math.max(...res.demo.map(r => r.frames.length));
    const top = i => Math.max(...res.table.map(t => t.cells[i].ops));
    const all = Math.max(...race.lanes.map((_, i) => top(i)));
    $('raceInput').textContent = 'Same input for all: ' + race.input(res.data);
    $('raceLanes').innerHTML = race.lanes.map((l, i) => `<article class="race-lane"><h4>${esc(l.name)}</h4><small>${esc(l.uses)}</small><b class="race-n"></b><p class="race-note" role="status"></p>${whyBox(i)}<div class="race-rows"></div>${l.py ? `<details><summary>Code</summary><pre>${esc(l.py)}</pre></details>` : ''}</article>`).join('');
    $('raceScrub').max = max;
    $('raceTable').innerHTML = `<tr><th>Input size</th>${race.lanes.map(l => `<th>${esc(l.name)}</th>`).join('')}</tr>` +
      res.table.map(t => `<tr><td>${t.n.toLocaleString()}</td>${t.cells.map((c, i) => `<td class="${res.wrong[i] ? 'off' : ''}"><span>${num(c)}</span><u style="width:${Math.max(2, Math.sqrt(c.ops / all) * 100)}%"></u></td>`).join('')}</tr>`).join('');
    $('raceVerdict').innerHTML = verdict();
    $('raceMine').innerHTML = mine();
    draw();
  }

  function load(id) {
    race = D.byId(id) || D.RACES[0];
    res = D.measure(race, Math.random);
    $('racePick').value = race.id;
    render();
  }
  function open(id) { $('race').classList.remove('hidden'); load(id); $('raceBody').scrollTop = 0; }
  function close() { stop(); $('race').classList.add('hidden'); }

  $('racePick').innerHTML = D.RACES.map(r => `<option value="${r.id}">${esc(r.title)}</option>`).join('');
  $('racePick').onchange = e => load(e.target.value);
  $('raceNew').onclick = () => load(race.id);
  $('racePlay').onclick = () => {
    if (timer) return stop();
    if (at >= max) at = 0;
    $('racePlay').textContent = '❚❚ Pause';
    // the whole race takes about 30 s at most, however long the slowest approach is
    timer = setInterval(() => { at = Math.min(max, at + Math.max(1, Math.round(max / 60))); draw(); if (at >= max) stop(); }, max > 60 ? 500 : 700);
  };
  $('raceStep').onclick = () => { stop(); at = Math.min(max, at + 1); draw(); };
  $('raceScrub').oninput = e => { stop(); at = +e.target.value; draw(); };
  $('raceClose').onclick = close;
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  document.addEventListener('click', e => {
    const open_ = e.target.closest('[data-race]');
    if (open_) return open(open_.dataset.race);
    if (e.target === $('race')) return close();
    const b = e.target.closest('#race button'); if (!b) return;
    if (b.dataset.bad) { stop(); at = +b.dataset.bad; draw(); }
    else if (b.dataset.racelevel) { close(); $('city').classList.add('hidden'); window.DSAQuest.openLevel(b.dataset.racelevel, 'city'); }
    else if (b.dataset.mine != null) {
      const l = race.lanes[+b.dataset.mine];
      close(); $('city').classList.add('hidden');
      // a level test is too small to show the difference, so race on a bigger input (kept small where recursion explodes)
      const big = race.make({ stairs: 12, coins: 14, bsearch: 200, unique: 31, queens: 5, lcs: 9 }[race.id] || 30, Math.random);
      window.DSAApp.against(l.name, l.py, Object.values(big).map(v => JSON.stringify(v)).join('\n'));
    }
  });
  window.DSARace = { open };
})();
