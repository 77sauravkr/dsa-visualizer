/* viz.js — keyed-DOM renderer: elements are reused between steps so CSS transitions animate. */
(function (root) {
  'use strict';
  const PITCH = 50;
  const COMMON_PTR = ['left', 'right', 'lo', 'hi', 'low', 'high', 'mid', 'slow', 'fast', 'start', 'end', 'l', 'r'];

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const flash = (e, cls) => { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); };

  function reconcile(parent, items, keyOf, make, update) {
    const map = parent._map || (parent._map = new Map());
    const seen = new Set();
    let prev = null;
    items.forEach((it, idx) => {
      const k = keyOf(it, idx);
      seen.add(k);
      let e = map.get(k);
      if (!e) { e = make(it, k); map.set(k, e); e.classList.add('enter'); }
      update(e, it, idx);
      const wantPrev = prev ? prev.nextSibling : parent.firstChild;
      if (e !== wantPrev) parent.insertBefore(e, wantPrev);
      prev = e;
    });
    for (const [k, e] of map) if (!seen.has(k)) { map.delete(k); e.remove(); }
  }

  // ---------- value formatting ----------
  function fmt(x, quote) {
    if (x === null) return 'null';
    switch (typeof x) {
      case 'number': return String(x);
      case 'boolean': return String(x);
      case 'string': return quote ? JSON.stringify(x) : (x === ' ' ? '␣' : x);
    }
    switch (x.t) {
      case 'u': return quote ? 'undefined' : '·';
      case 'n': case 'x': return x.v;
      case 'a': { const s = '[' + x.v.map(e => fmt(e, true)).join(',') + (x.n > x.v.length ? ',…' : '') + ']'; return s.length > 30 ? s.slice(0, 29) + '…' : s; }
      case 'm': return 'Map(' + x.n + ')';
      case 's': return 'Set(' + x.n + ')';
      case 'o': return (x.c || '') + '{…}';
    }
    return '?';
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const isScalar = v => v === null || typeof v !== 'object' || ['u', 'n', 'x'].includes(v.t);
  const isPrimitive = v => v === null || typeof v !== 'object' || v.t === 'u' || v.t === 'n';

  // ---------- change explanation ----------
  function describeChanges(pv, vars) {
    if (!pv) return [];
    const out = [];
    for (const k in vars) {
      const a = pv[k], b = vars[k];
      if (!(k in pv)) { out.push(`<b>${k}</b> created = ${esc(fmt(b, true))}`); continue; }
      if (same(a, b)) continue;
      if (a && b && a.t === 'a' && b.t === 'a' && !(b.v[0] && b.v[0].t === 'a')) {
        let c = 0;
        for (let i = 0; i < Math.max(a.v.length, b.v.length) && c < 3; i++) {
          if (!same(a.v[i], b.v[i])) { out.push(`<b>${k}[${i}]</b> ${esc(fmt(a.v[i], true))} → ${esc(fmt(b.v[i], true))}`); c++; }
        }
        if (a.n !== b.n) out.push(`<b>${k}.length</b> ${a.n} → ${b.n}`);
      } else if (a && b && a.t === 'a' && b.t === 'a') {
        let c = 0;
        for (let i = 0; i < b.v.length && c < 3; i++) for (let j = 0; j < (b.v[i].v || []).length && c < 3; j++) {
          const x = a.v[i] && a.v[i].v ? a.v[i].v[j] : undefined;
          if (!same(x, b.v[i].v[j])) { out.push(`<b>${k}[${i}][${j}]</b> ${esc(fmt(x === undefined ? { t: 'u' } : x, true))} → ${esc(fmt(b.v[i].v[j], true))}`); c++; }
        }
      } else if (a && b && a.t === 'm' && b.t === 'm') {
        const am = new Map(a.v.map(([x, y]) => [JSON.stringify(x), y]));
        b.v.forEach(([x, y]) => { const o = am.get(JSON.stringify(x)); if (o === undefined) out.push(`<b>${k}</b> added ${esc(fmt(x, true))} → ${esc(fmt(y, true))}`); else if (!same(o, y)) out.push(`<b>${k}</b>[${esc(fmt(x, true))}] ${esc(fmt(o, true))} → ${esc(fmt(y, true))}`); });
      } else if (a && b && a.t === 's' && b.t === 's') {
        const as = new Set(a.v.map(x => JSON.stringify(x)));
        b.v.forEach(x => { if (!as.has(JSON.stringify(x))) out.push(`<b>${k}</b> added ${esc(fmt(x, true))}`); });
      } else out.push(`<b>${k}</b> ${esc(fmt(a, true))} → ${esc(fmt(b, true))}`);
    }
    return out.slice(0, 7);
  }
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  // ---------- cards ----------
  function card(parent, key, kindTag) {
    const map = parent._cards || (parent._cards = new Map());
    let c = map.get(key);
    if (!c) {
      c = el('div', 'card enter');
      const h = el('div', 'card-h');
      h.append(el('b', 'nm', key), el('span', 'tag'));
      c.append(h, el('div', 'card-b'));
      map.set(key, c);
    }
    c.querySelector('.tag').textContent = kindTag;
    c._used = true;
    return c;
  }

  function renderArray(c, name, val, prev, vars, meta, kind) {
    const body = c.querySelector('.card-b');
    let box = body.querySelector('.arr');
    if (!box) { box = el('div', 'arr'); box.append(el('div', 'cells'), el('div', 'ptrs')); body.append(box); }
    const cellsEl = box.querySelector('.cells'), ptrsEl = box.querySelector('.ptrs');
    const items = kind === 'str' ? [...val].slice(0, 64).map(ch => ch) : val.v;
    const prevItems = prev ? (kind === 'str' ? (typeof prev === 'string' ? [...prev] : []) : (prev.t === 'a' ? prev.v : [])) : null;

    // pointers
    const dims = (meta.indexMap && meta.indexMap[name]) || [];
    const names = new Set([...(dims[0] || []), ...COMMON_PTR]);
    const ptrs = [];
    names.forEach(n => {
      const v = vars[n];
      if (n !== name && typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < items.length) ptrs.push({ name: n, idx: v });
    });
    const active = new Set(ptrs.map(p => p.idx));

    const nums = items.filter(x => typeof x === 'number');
    const maxAbs = nums.length === items.length && items.length >= 3 ? Math.max(1, ...nums.map(Math.abs)) : 0;

    reconcile(cellsEl, items, (_, i) => i, (x, i) => {
      const e = el('div', 'cell');
      const bar = el('div', 'bar'); const v = el('span', 'v'); const ix = el('span', 'ix', String(i));
      e.append(bar, v, ix); return e;
    }, (e, x, i) => {
      const t = fmt(x);
      const vEl = e.children[1];
      if (vEl.textContent !== t) {
        if (prevItems && i < prevItems.length) flash(e, 'wr'); else if (e.classList.contains('enter') === false && prevItems) flash(e, 'wr');
        vEl.textContent = t;
      }
      e.classList.toggle('hl', active.has(i));
      e.title = `${name}[${i}] = ${fmt(x, true)}`;
      e.children[0].style.height = maxAbs ? Math.max(6, Math.abs(x) / maxAbs * 100) + '%' : '0%';
      e.classList.toggle('neg', typeof x === 'number' && x < 0);
    });

    const ranks = new Map();
    reconcile(ptrsEl, ptrs, p => p.name, p => el('div', 'ptr'), (e, p) => {
      const r = ranks.get(p.idx) || 0; ranks.set(p.idx, r + 1);
      e.textContent = p.name;
      e.style.transform = `translate(${p.idx * PITCH}px, ${r * 22}px)`;
    });
    const maxRank = ptrs.length ? Math.max(...ranks.values()) : 0;
    ptrsEl.style.height = (maxRank * 22 + 4) + 'px';
    cellsEl.style.width = (items.length * PITCH) + 'px';
    if (ptrs.length) {
      const p = ptrs[0], x = p.idx * PITCH, v = box.scrollLeft, w = box.clientWidth;
      if (w && (x < v || x + PITCH > v + w)) box.scrollLeft = Math.max(0, x - w / 2);
    }
    let more = body.querySelector('.more');
    const total = kind === 'str' ? [...val].length : val.n;
    if (total > items.length) { if (!more) { more = el('div', 'more'); body.append(more); } more.textContent = `+ ${total - items.length} more not shown`; }
    else if (more) more.remove();
  }

  function renderGrid(c, name, val, prev, vars, meta) {
    const body = c.querySelector('.card-b');
    let g = body.querySelector('.grid2d');
    if (!g) { g = el('div', 'grid2d'); body.append(g); }
    const rows = val.v.length, cols = Math.max(0, ...val.v.map(r => (r.v || []).length));
    const dims = (meta.indexMap && meta.indexMap[name]) || [];
    const val0 = ns => { for (const n of ns || []) { const v = vars[n]; if (typeof v === 'number' && Number.isInteger(v)) return { n, v }; } return null; };
    const rp = (dims[0] || []).map(n => ({ n, v: vars[n] })).filter(p => typeof p.v === 'number' && Number.isInteger(p.v));
    const cp = (dims[1] || []).map(n => ({ n, v: vars[n] })).filter(p => typeof p.v === 'number' && Number.isInteger(p.v));
    void val0;
    const rowSet = new Set(rp.map(p => p.v)), colSet = new Set(cp.map(p => p.v));
    const items = [{ k: 'corner', type: 'corner' }];
    for (let j = 0; j < cols; j++) items.push({ k: 'c' + j, type: 'ch', j });
    for (let i = 0; i < rows; i++) {
      items.push({ k: 'r' + i, type: 'rh', i });
      const row = val.v[i].v || [];
      for (let j = 0; j < cols; j++) items.push({ k: `${i},${j}`, type: 'cell', i, j, x: row[j] });
    }
    g.style.gridTemplateColumns = `34px repeat(${cols}, 40px)`;
    const pr = prev && prev.t === 'a' ? prev.v : null;
    reconcile(g, items, it => it.k, it => el('div', 'g-' + it.type), (e, it) => {
      if (it.type === 'corner') return;
      if (it.type === 'ch') { e.textContent = it.j; e.classList.toggle('on', colSet.has(it.j)); e.dataset.p = cp.filter(p => p.v === it.j).map(p => p.n).join(','); return; }
      if (it.type === 'rh') { e.textContent = it.i; e.classList.toggle('on', rowSet.has(it.i)); e.dataset.p = rp.filter(p => p.v === it.i).map(p => p.n).join(','); return; }
      const t = it.x === undefined ? '' : fmt(it.x);
      if (e.textContent !== t) {
        const px = pr && pr[it.i] && pr[it.i].v ? pr[it.i].v[it.j] : undefined;
        if (pr && !same(px, it.x)) flash(e, 'wr');
        e.textContent = t;
      }
      e.classList.toggle('hl', rowSet.has(it.i) && colSet.has(it.j));
      e.classList.toggle('line', rowSet.has(it.i) !== colSet.has(it.j) && (rowSet.has(it.i) || colSet.has(it.j)));
    });
    let more = body.querySelector('.more');
    if (val.n > rows) { if (!more) { more = el('div', 'more'); body.append(more); } more.textContent = `+ ${val.n - rows} more rows not shown`; } else if (more) more.remove();
  }

  function renderKV(c, name, val, prev, isSet) {
    const body = c.querySelector('.card-b');
    let box = body.querySelector('.kv');
    if (!box) { box = el('div', 'kv'); body.append(box); }
    const pm = new Map();
    if (prev && prev.t === val.t) (prev.v || []).forEach(x => pm.set(isSet ? JSON.stringify(x) : JSON.stringify(x[0]), isSet ? 1 : JSON.stringify(x[1])));
    const items = isSet ? val.v.map(x => ({ k: x, v: null })) : val.t === 'o' ? val.v.map(([k, v]) => ({ k, v })) : val.v.map(([k, v]) => ({ k, v }));
    reconcile(box, items, it => JSON.stringify(it.k), it => { const e = el('div', 'entry'); e.append(el('span', 'ek'), el('span', 'arrow', isSet ? '' : '→'), el('span', 'ev')); return e; }, (e, it) => {
      e.children[0].textContent = fmt(it.k, typeof it.k === 'string' && val.t !== 'o' ? true : false);
      if (!isSet) e.children[2].textContent = fmt(it.v, true);
      if (prev) {
        const old = pm.get(JSON.stringify(it.k));
        if (old === undefined) flash(e, 'wr');
        else if (!isSet && old !== JSON.stringify(it.v)) flash(e, 'wr');
      }
    });
    let more = body.querySelector('.more');
    if (val.n > items.length) { if (!more) { more = el('div', 'more'); body.append(more); } more.textContent = `+ ${val.n - items.length} more`; } else if (more) more.remove();
    const empty = body.querySelector('.empty');
    if (!items.length) { if (!empty) body.append(el('div', 'empty', 'empty')); } else if (empty) empty.remove();
  }


  // ---------- picture layouts: linked list, binary tree, graph ----------
  const SVGNS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs, text) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
  const diagramBox = (c, cls) => { const body = c.querySelector('.card-b'); let b = body.querySelector('.' + cls); if (!b) { b = el('div', cls); body.append(b); } return b; };

  function renderList(c, name, val, prev) {
    const box = diagramBox(c, 'lst');
    const pv = prev && prev.t === 'a' ? prev.v : [];
    const html = val.v.map((x, i) => {
      const changed = !(i < pv.length && same(pv[i], x));
      return `<span class="ln${changed && prev ? ' wr' : ''}"><span class="lv">${esc(fmt(x, true))}</span><span class="lp"></span></span><span class="la">→</span>`;
    }).join('') + '<span class="lnull">null</span>' + (val.n > val.v.length ? `<span class="more-inline">+${val.n - val.v.length} more</span>` : '');
    box.innerHTML = val.v.length ? `<span class="lhead">head</span><span class="la">→</span>` + html : '<span class="lnull">null (empty list)</span>';
  }

  // level-order with nulls -> nodes {v, l, r, depth, path}
  function buildTree(arr) {
    if (!arr.length || arr[0] === null) return null;
    const mk = (v, path, depth) => ({ v, path, depth, l: null, r: null });
    const root = mk(arr[0], '', 0), q = [root]; let i = 1;
    while (q.length && i < arr.length) {
      const n = q.shift();
      if (i < arr.length) { const x = arr[i++]; if (x !== null) { n.l = mk(x, n.path + 'L', n.depth + 1); q.push(n.l); } }
      if (i < arr.length) { const x = arr[i++]; if (x !== null) { n.r = mk(x, n.path + 'R', n.depth + 1); q.push(n.r); } }
    }
    return root;
  }
  function renderTree(c, name, val, prev, vars) {
    const box = diagramBox(c, 'tre');
    const root = buildTree(val.v);
    if (!root) { box.innerHTML = '<span class="lnull">null (empty tree)</span>'; return; }
    const old = new Map(); const po = prev && prev.t === 'a' && prev.c === 'tree' ? buildTree(prev.v) : null;
    (function walk(n) { if (!n) return; old.set(n.path, n.v); walk(n.l); walk(n.r); })(po);
    const nodes = []; let xi = 0, maxD = 0;
    (function layout(n) { if (!n) return; layout(n.l); n.x = xi++; nodes.push(n); maxD = Math.max(maxD, n.depth); layout(n.r); })(root);
    const GX = 44, GY = 58, R = 17;
    const W = Math.max(xi * GX, GX) + 10, H = (maxD + 1) * GY + 10;
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'treesvg' });
    const pos = n => [n.x * GX + GX / 2 + 5, n.depth * GY + R + 6];
    nodes.forEach(n => [n.l, n.r].forEach(ch => { if (ch) { const [x1, y1] = pos(n), [x2, y2] = pos(ch); svg.append(svgEl('line', { x1, y1, x2, y2, class: 'edge' })); } }));
    nodes.forEach(n => {
      const [x, y] = pos(n);
      const changed = po && !(old.has(n.path) && same(old.get(n.path), n.v));
      svg.append(svgEl('circle', { cx: x, cy: y, r: R, class: 'nd' + (changed ? ' wr' : '') }));
      svg.append(svgEl('text', { x, y: y + 4.5, 'text-anchor': 'middle', class: 'nt' }, fmt(n.v)));
    });
    box.replaceChildren(svg);
    if (val.n > val.v.length) box.append(el('div', 'more', '+ more nodes not shown'));
  }

  // ----- graph: adjacency list, adjacency matrix or edge list, found by variable name + shape
  const EDGE_NAME = /edge|connection|road|flight|prerequisite|pairs|times|relation|trust|link/i;
  const ADJ_NAME = /^(graph|adj|adjlist|adjacency|g|gr|neighbors|neighbours|nbrs|tree)$|adj|graph/i;
  const VISIT_NAME = /^(vis|visited|seen|done|color|colour|state|inqueue)$/i;
  const CUR_NAME = /^(node|u|v|cur|curr|current|src|source|start|s|city|vertex|x|nxt|nei|neighbor|neighbour|child)$/i;
  function graphOf(name, val) {
    if (!val || val.t !== 'a' || !val.v.length || !(val.v[0] && val.v[0].t === 'a') || val.v.length > 40) return null;
    const rows = val.v.map(r => (r && r.v) || []);
    if (!rows.every(r => r.every(x => typeof x === 'number' && Number.isInteger(x) && x >= 0))) return null;
    const n = rows.length;
    if (EDGE_NAME.test(name) && rows.every(r => r.length === 2 || r.length === 3)) {
      const mx = Math.max(...rows.map(r => Math.max(r[0], r[1])));
      if (mx > 40) return null;
      return { n: mx + 1, edges: rows.map(r => [r[0], r[1], r[2]]), directed: false, kind: 'edge list' };
    }
    if (ADJ_NAME.test(name)) {
      const square = rows.every(r => r.length === n) && rows.every(r => r.every(x => x <= 1)) && n > 1;
      if (square) { const e = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (rows[i][j]) e.push([i, j]); return { n, edges: e, directed: !e.every(([a, b]) => rows[b][a]), kind: 'adjacency matrix' }; }
      if (rows.every(r => r.every(x => x < n))) {
        const e = []; rows.forEach((r, i) => r.forEach(j => e.push([i, j])));
        const set = new Set(e.map(([a, b]) => a + ',' + b));
        return { n, edges: e, directed: !e.every(([a, b]) => set.has(b + ',' + a)), kind: 'adjacency list' };
      }
    }
    return null;
  }
  function renderGraph(c, g, vars) {
    const box = diagramBox(c, 'gra');
    const R = 17, S = Math.max(150, Math.min(260, g.n * 22)), cx = S + 10, cy = S + 10;
    const pts = Array.from({ length: g.n }, (_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / g.n; return [cx + S * Math.cos(a) * 0.9, cy + S * Math.sin(a) * 0.9]; });
    const svg = svgEl('svg', { viewBox: `0 0 ${cx * 2} ${cy * 2}`, width: Math.min(cx * 2, 520), class: 'graphsvg' });
    svg.append((() => { const d = svgEl('defs', {}); const m = svgEl('marker', { id: 'arw', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }); m.append(svgEl('path', { d: 'M0 0L10 5L0 10z', class: 'arrowhead' })); d.append(m); return d; })());
    const seenE = new Set();
    g.edges.forEach(([a, b, w]) => {
      if (a >= g.n || b >= g.n) return;
      const k = g.directed ? a + '>' + b : Math.min(a, b) + '-' + Math.max(a, b);
      if (seenE.has(k)) return; seenE.add(k);
      const [x1, y1] = pts[a], [x2, y2] = pts[b];
      if (a === b) { svg.append(svgEl('circle', { cx: x1, cy: y1 - R - 6, r: 9, class: 'edge', fill: 'none' })); return; }
      const d = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / d, uy = (y2 - y1) / d;
      svg.append(svgEl('line', { x1: x1 + ux * R, y1: y1 + uy * R, x2: x2 - ux * (R + (g.directed ? 2 : 0)), y2: y2 - uy * (R + (g.directed ? 2 : 0)), class: 'edge', ...(g.directed ? { 'marker-end': 'url(#arw)' } : {}) }));
      if (w !== undefined) svg.append(svgEl('text', { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 4, 'text-anchor': 'middle', class: 'ew' }, String(w)));
    });
    const visited = new Set(), current = new Set();
    for (const k in vars) {
      const v = vars[k];
      if (VISIT_NAME.test(k) && v && v.t === 'a') v.v.forEach((x, i) => { if (x === true || (typeof x === 'number' && x > 0)) visited.add(i); });
      if (VISIT_NAME.test(k) && v && v.t === 's') v.v.forEach(x => { if (typeof x === 'number') visited.add(x); });
      if (CUR_NAME.test(k) && typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < g.n) current.add(v);
    }
    pts.forEach(([x, y], i) => {
      svg.append(svgEl('circle', { cx: x, cy: y, r: R, class: 'nd' + (visited.has(i) ? ' vis' : '') + (current.has(i) ? ' cur' : '') }));
      svg.append(svgEl('text', { x, y: y + 4.5, 'text-anchor': 'middle', class: 'nt' }, String(i)));
    });
    box.replaceChildren(svg);
  }

  // ---------- main renderer ----------
  const Viz = {
    init(refs) { this.r = refs; },
    clear() {
      for (const k of ['collections', 'scalars', 'stack']) { const n = this.r[k]; n.innerHTML = ''; n._map = null; n._cards = null; }
      this.r.explain.innerHTML = '';
    },
    /** step: current step, prev: previous step in the same run (or null), ctx: {meta, lines, index, total} */
    render(step, prev, ctx) {
      const r = this.r, meta = ctx.meta;
      const vars = step.vars || {};
      const sameFrame = prev && prev.stack.length === step.stack.length && prev.stack.length &&
        prev.stack[prev.stack.length - 1].id === step.stack[step.stack.length - 1].id;
      const pv = sameFrame && prev.vars ? prev.vars : null;

      // collections
      const cols = r.collections;
      if (!cols._cards) cols._cards = new Map();
      cols._cards.forEach(c => { c._used = false; });
      const scalars = [];
      for (const name in vars) {
        const v = vars[name];
        if (typeof v === 'string' && v.length > 1 && meta.indexMap && meta.indexMap[name]) {
          const c = card(cols, name, `string · ${[...v].length}`);
          renderArray(c, name, v, pv ? pv[name] : null, vars, meta, 'str');
        } else if (v && typeof v === 'object' && v.t === 'a') {
          const grid = v.v.length && v.v[0] && v.v[0].t === 'a';
          const c = card(cols, name, grid ? `2D array · ${v.n}×${v.v[0].n}` : v.c === 'list' ? `linked list · ${v.n} nodes` : v.c === 'tree' ? `binary tree · ${v.n} slots` : v.c === 'stack' ? `stack (top first) · ${v.n}` : v.c === 'queue' ? `queue (front first) · ${v.n}` : v.c === 'pq' ? `priority queue · ${v.n}` : `array · ${v.n}`);
          if (grid) renderGrid(c, name, v, pv ? pv[name] : null, vars, meta);
          else if (v.c === 'list') renderList(c, name, v, pv ? pv[name] : null);
          else if (v.c === 'tree') renderTree(c, name, v, pv ? pv[name] : null, vars);
          else renderArray(c, name, v, pv ? pv[name] : null, vars, meta, 'arr');
          const g = grid ? graphOf(name, v) : null;
          if (g) renderGraph(card(cols, name + ' · graph', `${g.kind} drawn as a ${g.directed ? 'directed' : 'undirected'} graph · ${g.n} nodes`), g, vars);
        } else if (v && typeof v === 'object' && (v.t === 'm' || v.t === 's' || v.t === 'o')) {
          const tag = v.t === 'm' ? `Map · ${v.n}` : v.t === 's' ? `Set · ${v.n}` : `${v.c || 'object'} · ${v.n} keys`;
          const c = card(cols, name, tag);
          renderKV(c, name, v, pv ? pv[name] : null, v.t === 's');
        } else if (isScalar(v) || isPrimitive(v)) scalars.push({ name, v });
      }
      // sync card DOM
      const used = [...cols._cards.entries()].filter(([, c]) => c._used);
      cols._cards.forEach((c, k) => { if (!c._used) { c.remove(); cols._cards.delete(k); } });
      used.forEach(([, c], i) => { if (cols.children[i] !== c) cols.insertBefore(c, cols.children[i] || null); });

      reconcile(r.scalars, scalars, s => s.name, () => { const e = el('div', 'var'); e.append(el('span', 'vn'), el('span', 'vv')); return e; }, (e, s) => {
        e.children[0].textContent = s.name;
        const t = fmt(s.v, true);
        if (e.children[1].textContent !== t) { if (pv && s.name in pv) flash(e, 'wr'); e.children[1].textContent = t; }
      });
      r.scalars.parentElement.classList.toggle('hidden', !scalars.length);

      // call stack
      const frames = step.stack.slice().reverse();
      reconcile(r.stack, frames, f => f.id, () => { const e = el('div', 'frame'); e.append(el('span', 'fn'), el('span', 'fa'), el('span', 'fl')); return e; }, (e, f, i) => {
        e.children[0].textContent = f.name;
        e.children[1].textContent = '(' + Object.entries(f.args || {}).map(([k, v]) => `${k}=${fmt(v, true)}`).join(', ') + ')';
        e.children[2].textContent = 'line ' + f.line;
        e.classList.toggle('top', i === 0);
      });
      r.stack.parentElement.classList.toggle('hidden', step.stack.length < 2 && !ctx.alwaysStack);

      // explanation
      const lineText = (ctx.lines[step.line - 1] || '').trim();
      const top = step.stack[step.stack.length - 1];
      let html = '';
      if (step.k === 'c') html = `<div class="ex-t"><span class="pill call">CALL</span> <code>${esc(top ? top.name : '')}(${esc(Object.entries(step.vars || {}).map(([k, v]) => `${k}=${fmt(v, true)}`).join(', '))})</code></div>`;
      else if (step.k === 'r') html = `<div class="ex-t"><span class="pill ret">RETURN</span> <code>${esc(top ? top.name : '')}</code> returns <code>${esc(fmt(step.ret, true))}</code></div>`;
      else html = `<div class="ex-t"><span class="pill run">NEXT</span> line ${step.line}: <code>${esc(lineText)}</code></div>`;
      const ch = describeChanges(pv, vars);
      if (ch.length) html += `<ul class="ex-c">${ch.map(c => `<li>${c}</li>`).join('')}</ul>`;
      else if (step.k === 'l' && !prev) html += '<div class="ex-n">Initial state — press ▶ or → to step.</div>';
      r.explain.innerHTML = html;
    }
  };

  Viz.create = refs => Object.assign(Object.create(Viz), { r: refs });   // an independent renderer (the compare view uses two)
  root.DSAViz = Viz;
  root.DSAFmt = { fmt };
})(window);
