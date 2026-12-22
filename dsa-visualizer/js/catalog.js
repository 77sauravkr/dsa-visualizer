/* catalog.js — the problem browser: every problem of each site by number or name. Opens with the Problems button or
   Ctrl/Cmd+K. catalog/*.json holds only number, name, difficulty and link (tools/build-catalog.js). */
(function (root) {
  'use strict';
  const SITES = {
    leetcode: { name: 'LeetCode', url: s => `https://leetcode.com/problems/${s}/`, fetch: true, home: 'https://leetcode.com/problemset/' },
    gfg: { name: 'GFG', url: s => `https://www.geeksforgeeks.org/problems/${s}/1`, fetch: true, home: 'https://www.geeksforgeeks.org/explore' },
    tuf: { name: 'TUF', url: s => `https://takeuforward.org/practice/dsa/${s}`, fetch: false, home: 'https://takeuforward.org/practice/dsa' },
    ninjas: { name: 'Coding Ninjas', url: s => `https://www.naukri.com/code360/problems/${s}`, fetch: true, home: 'https://www.naukri.com/code360/problems' }
  };
  const DIFF = ['', 'Easy', 'Medium', 'Hard'];

  // a number matches the problem number first; words must all appear in the name, in any order
  function search(rows, query, diff = 0) {
    const q = query.trim().toLowerCase().replace(/^#/, '');
    const list = diff ? rows.filter(r => r[3] === diff) : rows;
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
  let site = 'leetcode', shown = 100, pick = 0, status = new Map();

  async function load(name) {
    if (!data[name]) data[name] = fetch(`catalog/${name}.json`).then(r => r.ok ? r.json() : null).catch(() => null)
      .then(j => { if (!j) delete data[name]; return j; });
    return data[name];
  }

  async function render() {
    const s = SITES[site], want = site, box = $('catList');
    document.querySelectorAll('[data-site]').forEach(b => b.classList.toggle('on', b.dataset.site === site));
    $('catHome').href = s.home; $('catHome').textContent = `Open ${s.name} ↗`;
    const j = await load(site);
    if (want !== site) return;
    if (!j) {
      $('catCount').textContent = '';
      box.innerHTML = `<p class="hint">The ${s.name} list has not been added yet. Paste a ${s.name} link in the bar at the top, or open the site.</p>`;
      return;
    }
    const found = search(j.rows, $('catFind').value, +$('catDiff').value), page = found.slice(0, shown);
    pick = Math.max(0, Math.min(pick, page.length - 1));
    $('catCount').textContent = `${found.length.toLocaleString()} of ${j.rows.length.toLocaleString()} · list of ${j.updated}`;
    box.innerHTML = page.map(([n, name, slug, d, paid], i) => {
      const url = s.url(slug), mark = status.get(url);
      return `<a class="cat-row${i === pick ? ' cur' : ''}" href="${esc(url)}" target="_blank" rel="noopener" data-i="${i}" data-paid="${paid}">
        <span class="cat-mark">${mark === 'solved' ? '✓' : mark ? '•' : ''}</span><span class="cat-n">${n}</span><span class="nm">${esc(name)}${paid ? ' 🔒' : ''}</span><span class="d-${DIFF[d]}">${DIFF[d]}</span></a>`;
    }).join('') + (found.length > page.length ? '<button id="catMore">Show more</button>' : found.length ? '' : '<p class="hint">Nothing matches.</p>');
    if ($('catMore')) $('catMore').onclick = () => { shown += 200; render(); };
  }

  // load it into the editor where the runner can read the page; otherwise the link just opens the site
  function choose(e) {
    const row = e.target.closest('.cat-row');
    if (!row || e.ctrlKey || e.metaKey || e.shiftKey || !SITES[site].fetch || row.dataset.paid === '1') return;
    e.preventDefault(); close();
    $('probUrl').value = row.href; $('probForm').requestSubmit();
  }

  async function open() {
    $('catalog').classList.remove('hidden'); shown = 100; pick = 0;
    $('catFind').focus(); $('catFind').select();
    render();
    try {                                                  // ✓ for solved, • for tried
      status = new Map((await root.DSALibrary.list()).filter(x => x.q.url).map(x => [x.q.url, x.sols.some(s => s.accepted) ? 'solved' : 'tried']));
      render();
    } catch (e) { /* no saved work */ }
  }
  const close = () => $('catalog').classList.add('hidden');
  const reset = () => { shown = 100; pick = 0; $('catList').scrollTop = 0; render(); };

  $('catalogBtn').onclick = open;
  $('catClose').onclick = close;
  $('catalog').addEventListener('click', e => { if (e.target === $('catalog')) close(); });
  $('catList').addEventListener('click', choose);
  $('catFind').addEventListener('input', reset);
  $('catDiff').addEventListener('change', reset);
  document.querySelectorAll('[data-site]').forEach(b => { b.onclick = () => { site = b.dataset.site; reset(); $('catFind').focus(); }; });
  document.addEventListener('keydown', e => {
    const isOpen = !$('catalog').classList.contains('hidden');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (isOpen) close(); else open(); return; }
    if (!isOpen) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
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
