/* catalog.js — the problem browser: every problem of each site by number or name. Opens with the Problems button or
   Ctrl/Cmd+K. catalog/*.json holds only number, name, difficulty and link (tools/build-catalog.js). */
(function (root) {
  'use strict';
  const SITES = {
    solved: { name: 'Solved here', url: s => `https://dsa-visualizer-nu-nine.vercel.app/#solved=${s}`, fetch: true, home: '' },      // our own solutions: tools/build-solved.js
    leetcode: { name: 'LeetCode', url: s => `https://leetcode.com/problems/${s}/`, fetch: true, home: 'https://leetcode.com/problemset/' },
    gfg: { name: 'GFG', url: s => `https://www.geeksforgeeks.org/problems/${s}/1`, fetch: true, home: 'https://www.geeksforgeeks.org/explore' },
    tuf: { name: 'TUF', url: s => `https://takeuforward.org/practice/dsa/${s}`, fetch: false, home: 'https://takeuforward.org/practice/dsa' },
    ninjas: { name: 'Coding Ninjas', url: s => `https://www.naukri.com/code360/problems/${s}`, fetch: true, home: 'https://www.naukri.com/code360/problems' }
  };
  const DIFF = ['', 'Easy', 'Medium', 'Hard'];

  // a number matches the problem number first; words must all appear in the name, in any order.
  // topic and company are positions in the file's lists, -1 for any
  function search(rows, query, diff = 0, topic = -1, company = -1) {
    const q = query.trim().toLowerCase().replace(/^#/, '');
    const list = rows.filter(r => (!diff || r[3] === diff) && (topic < 0 || (r[5] || []).includes(topic)) && (company < 0 || (r[6] || []).includes(company)));
    if (!q) return list;
    if (/^\d+$/.test(q)) {
      const exact = list.filter(r => String(r[0]) === q);
      return exact.concat(list.filter(r => String(r[0]) !== q && (String(r[0]).startsWith(q) || r[1].toLowerCase().includes(q))));
    }
    const words = q.split(/\s+/);
    return list.filter(r => words.every(w => r[1].toLowerCase().includes(w)))
      .sort((a, b) => b[1].toLowerCase().startsWith(q) - a[1].toLowerCase().startsWith(q));
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { search, SITES }; return; }

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const data = {};
  let site = 'solved', view = 'all', shown = 100, pick = 0, editing = '', tried = new Map(), marks = {}, found = [], filled = '';

  async function load(name) {
    if (!data[name]) data[name] = fetch(`catalog/${name}.json`).then(r => r.ok ? r.json() : null).catch(() => null)
      .then(j => { if (!j) delete data[name]; return j; });
    return data[name];
  }

  // ---------- your marks ----------
  const isSolved = url => (marks[url] && marks[url].done) || tried.get(url) === 'solved';
  const sheetNames = () => [...new Set(Object.values(marks).flatMap(m => m.sheets || []))].sort();
  const mine = () => view === 'star' || view === 'note' || view.startsWith('sheet:');      // lists made of your marks, all sites together
  let saving;
  function change(item, patch) {
    const old = marks[item.url] || { star: false, done: false, note: '', sheets: [] };
    marks[item.url] = Object.assign({}, old, { site: item.site, n: item.n, title: item.title, d: item.d }, patch, { at: Date.now() });
    clearTimeout(saving);
    saving = setTimeout(() => { saving = null; DSAStore.setSettings({ marks }).then(() => { if (root.DSASync) root.DSASync.soon(); }).catch(() => {}); }, 300);
  }

  function fillSelects(j) {
    const views = [['all', 'All problems'], ['unsolved', 'Not solved'], ['solved', 'Solved'], ['star', '★ Bookmarks'], ['note', 'With notes'], ...sheetNames().map(n => ['sheet:' + n, 'Sheet: ' + n])];
    if (!views.some(v => v[0] === view)) view = 'all';
    $('catView').innerHTML = views.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
    $('catView').value = view;
    // topic and company names differ per site, so refill only when the site changes
    const key = mine() || !j ? '' : site;
    if (key === filled) return;
    filled = key;
    for (const [id, label, list, col] of [['catTopic', 'All topics', key ? j.topics : [], 5], ['catCompany', 'All companies', key ? j.companies : [], 6]]) {
      const count = new Array((list || []).length).fill(0);
      if (key) j.rows.forEach(r => (r[col] || []).forEach(i => count[i]++));
      $(id).innerHTML = `<option value="-1">${label}</option>` + (list || []).map((name, i) => [name, i]).sort((a, b) => count[b[1]] - count[a[1]])
        .map(([name, i]) => `<option value="${i}">${esc(name)} (${count[i]})</option>`).join('');
      $(id).classList.toggle('hidden', !(list || []).length);
    }
  }

  function items(j) {
    const q = $('catFind').value, diff = +$('catDiff').value;
    if (mine()) {
      const rows = Object.entries(marks).filter(([, m]) => view === 'star' ? m.star : view === 'note' ? m.note : (m.sheets || []).includes(view.slice(6)))
        .map(([url, m]) => [m.n, m.title, url, m.d, 0, [], [], url, m.site]);
      return search(rows, q, diff).map(r => ({ url: r[7], site: SITES[r[8]] ? r[8] : 'leetcode', n: r[0], title: r[1], d: r[3], paid: 0 }));
    }
    if (!j) return [];
    const all = search(j.rows, q, diff, +($('catTopic').value || -1), +($('catCompany').value || -1))
      .map(r => ({ url: SITES[site].url(r[2]), site, n: r[0], title: r[1], d: r[3], paid: r[4] }));
    return view === 'solved' ? all.filter(x => isSolved(x.url)) : view === 'unsolved' ? all.filter(x => !isSolved(x.url)) : all;
  }

  function editor(x) {
    const m = marks[x.url] || {}, on = m.sheets || [];
    return `<div class="cat-edit"><div class="row"><button data-act="star" class="${m.star ? 'on' : ''}">★ Bookmark</button><button data-act="done" class="${m.done ? 'on' : ''}">✓ Solved</button>
      ${sheetNames().map(n => `<button data-sheet="${esc(n)}" class="${on.includes(n) ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>
      <div class="row"><input data-newsheet maxlength="40" placeholder="New sheet name"><button data-act="sheet">Add to new sheet</button></div>
      <textarea data-note maxlength="4000" placeholder="Your notes: approach, mistakes, complexity">${esc(m.note || '')}</textarea></div>`;
  }

  async function render() {
    const s = SITES[site], want = site, box = $('catList');
    document.querySelectorAll('[data-site]').forEach(b => b.classList.toggle('on', !mine() && b.dataset.site === site));
    $('catHome').classList.toggle('hidden', !s.home); $('catHome').href = s.home || '#'; $('catHome').textContent = `Open ${s.name} ↗`;
    const j = await load(site);
    if (want !== site) return;
    if (!j && site !== 'solved') document.querySelector(`[data-site="${site}"]`).classList.add('hidden');      // no list yet: links from that site still work in the bar at the top
    fillSelects(j);
    if (!j && !mine()) {
      found = [];
      $('catCount').textContent = ''; $('catDone').textContent = ''; $('catBar').style.width = '0';
      box.innerHTML = `<p class="hint">The ${s.name} list has not been added yet. Paste a ${s.name} link in the bar at the top, or open the site.</p>`;
      return;
    }
    found = items(j);
    const page = found.slice(0, shown), done = found.filter(x => isSolved(x.url)).length;
    pick = Math.max(0, Math.min(pick, page.length - 1));
    $('catCount').textContent = `${found.length.toLocaleString()} problem${found.length === 1 ? '' : 's'}` + (mine() ? '' : ` · list of ${j.updated}`);
    $('catDone').textContent = `${done.toLocaleString()} / ${found.length.toLocaleString()} solved`;
    $('catBar').style.width = (found.length ? done / found.length * 100 : 0) + '%';
    box.innerHTML = page.map((x, i) => {
      const m = marks[x.url] || {};
      return `<div class="cat-item"><a class="cat-row${i === pick ? ' cur' : ''}" href="${esc(x.url)}" target="_blank" rel="noopener" data-i="${i}">
        <span class="cat-mark">${isSolved(x.url) ? '✓' : tried.has(x.url) ? '•' : ''}</span><span class="cat-n">${x.n}</span><span class="nm">${esc(x.title)}${x.paid ? ' 🔒' : ''}${m.note ? ' 📝' : ''}</span><span class="d-${DIFF[x.d]}">${DIFF[x.d]}</span></a>
        <button class="cat-more" data-edit="${i}" aria-label="Bookmark, note and sheets">${m.star ? '★' : '☆'}</button>${editing === x.url ? editor(x) : ''}</div>`;
    }).join('') + (found.length > page.length ? '<button id="catMore">Show more</button>' : found.length ? '' : '<p class="hint">Nothing matches.</p>');
    if ($('catMore')) $('catMore').onclick = () => { shown += 200; render(); };
  }

  // load it into the editor where the runner can read the page; otherwise the site opens
  const loadable = x => SITES[x.site].fetch && !x.paid;
  async function openSolved(id) {
    const j = await load('solved'), row = j && j.rows.find(r => r[2] === id);
    if (!row) return;
    close();
    await root.DSAApp.loadSolved({ id, title: row[1], url: SITES.solved.url(id), difficulty: DIFF[row[3]] }, j.items[id]);
  }
  const solvedId = url => (String(url).match(/#solved=([\w-]+)$/) || [])[1];
  function fromHash() { const id = solvedId(location.hash); if (id) { history.replaceState(null, '', location.pathname + location.search); openSolved(id); } }
  addEventListener('hashchange', fromHash);
  function load_(x) { const id = solvedId(x.url); if (id) return openSolved(id); close(); $('probUrl').value = x.url; $('probForm').requestSubmit(); }

  function click(e) {
    const row = e.target.closest('.cat-row'), more = e.target.closest('[data-edit]'), act = e.target.closest('[data-act],[data-sheet]');
    if (row) {
      const x = found[+row.dataset.i];
      if (x && loadable(x) && !(e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); load_(x); }
    } else if (more) {
      const x = found[+more.dataset.edit];
      editing = editing === x.url ? '' : x.url; render();
    } else if (act) {
      const x = found.find(f => f.url === editing); if (!x) return;
      const m = marks[x.url] || {}, sheets = m.sheets || [];
      if (act.dataset.sheet != null) change(x, { sheets: sheets.includes(act.dataset.sheet) ? sheets.filter(n => n !== act.dataset.sheet) : [...sheets, act.dataset.sheet] });
      else if (act.dataset.act === 'sheet') {
        const name = $('catList').querySelector('[data-newsheet]').value.trim();
        if (!name) return;
        change(x, { sheets: [...new Set([...sheets, name])] });
      } else change(x, { [act.dataset.act]: !m[act.dataset.act] });
      render();
    }
  }

  function random() {
    const pool = found.filter(x => !isSolved(x.url) && !x.paid);
    if (!pool.length) return root.DSAApp.toast('Nothing unsolved in this list.');
    const x = pool[Math.floor(Math.random() * pool.length)];
    if (loadable(x)) load_(x); else window.open(x.url, '_blank', 'noopener');
  }

  async function open() {
    $('catalog').classList.remove('hidden'); shown = 100; pick = 0; editing = '';
    $('catFind').focus(); $('catFind').select();
    // the GFG list is optional (node tools/build-catalog.js gfg): no list, no tab
    fetch('catalog/gfg.json', { method: 'HEAD' }).then(r => { if (r.status === 404) document.querySelector('.cat-tabs [data-site="gfg"]').classList.add('hidden'); }).catch(() => {});
    try {
      if (!saving) marks = (await DSAStore.settings()).marks || {};
      tried = new Map((await root.DSALibrary.list()).filter(x => x.q.url).map(x => [x.q.url, x.sols.some(s => s.accepted) ? 'solved' : 'tried']));
    } catch (e) { /* no saved work */ }
    render();
  }
  const close = () => $('catalog').classList.add('hidden');
  const reset = () => { shown = 100; pick = 0; editing = ''; $('catList').scrollTop = 0; render(); };

  // open the list already filtered to a topic (DSA City)
  async function openTopic(tag) {
    site = 'leetcode'; view = 'all'; $('catFind').value = ''; $('catDiff').value = '0';
    await open(); await render();
    const option = [...$('catTopic').options].find(o => o.textContent.startsWith(tag + ' ('));
    if (option) { $('catTopic').value = option.value; reset(); }
  }
  root.DSACatalog = { openTopic, fromHash };

  $('catalogBtn').onclick = open;
  $('catClose').onclick = close;
  $('catRandom').onclick = random;
  $('catalog').addEventListener('click', e => { if (e.target === $('catalog')) close(); });
  $('catList').addEventListener('click', click);
  $('catList').addEventListener('input', e => {
    const x = e.target.hasAttribute('data-note') && found.find(f => f.url === editing);
    if (x) change(x, { note: e.target.value });
  });
  $('catFind').addEventListener('input', reset);
  for (const id of ['catDiff', 'catTopic', 'catCompany']) $(id).addEventListener('change', reset);
  $('catView').addEventListener('change', () => { view = $('catView').value; reset(); });
  document.querySelectorAll('[data-site]').forEach(b => { b.onclick = () => { site = b.dataset.site; if (mine()) view = 'all'; reset(); $('catFind').focus(); }; });
  document.addEventListener('keydown', e => {
    const isOpen = !$('catalog').classList.contains('hidden');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (isOpen) close(); else open(); return; }
    if (!isOpen) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
      e.preventDefault();
      const rows = [...$('catList').querySelectorAll('.cat-row')];
      pick = Math.max(0, Math.min(rows.length - 1, pick + (e.key === 'ArrowDown' ? 1 : -1)));
      rows.forEach((r, i) => r.classList.toggle('cur', i === pick));
      if (rows[pick]) rows[pick].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && e.target === $('catFind')) {
      const row = $('catList').querySelectorAll('.cat-row')[pick];
      if (row) row.click();
    }
  });
})(this);
