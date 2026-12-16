/* complexity.js — fit measured growth to Big-O models + draw an SVG chart. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.DSAComplexity = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MODELS = [
    { id: '1', label: 'O(1)', f: () => 1 },
    { id: 'logn', label: 'O(log n)', f: n => Math.log2(n) },
    { id: 'n', label: 'O(n)', f: n => n },
    { id: 'nlogn', label: 'O(n log n)', f: n => n * Math.log2(n) },
    { id: 'n2', label: 'O(n²)', f: n => n * n },
    { id: 'n3', label: 'O(n³)', f: n => n * n * n },
    { id: 'exp16', label: 'O(2ⁿ)', exp: true, f: n => Math.pow(1.6, n) },
    { id: 'exp2', label: 'O(2ⁿ)', exp: true, f: n => Math.pow(2, n) }
  ];

  // For every model f, least-squares fit  y = a·f(n) + b  (b absorbs constant overhead such as setup
  // statements), score = unexplained share of variance. Lowest wins; near-ties go to the simpler model.
  function fit(points, opts) {
    const o = Object.assign({ exp: true, nlogn: true }, opts);
    const pts = points.filter(p => p.n >= 2 && p.y != null).sort((a, b) => a.n - b.n);
    if (pts.length < 3) return null;
    const y = pts.map(p => p.y), N = y.length;
    const my = y.reduce((s, v) => s + v, 0) / N;
    const sst = y.reduce((s, v) => s + (v - my) * (v - my), 0);
    if (Math.max(...y) <= Math.min(...y) * 1.25 + 2 || sst < 1e-9) return { label: 'O(1)', id: '1', err: 0 };
    const scored = [];
    for (const m of MODELS) {
      if (m.id === '1' || (!o.exp && m.exp) || (!o.nlogn && m.id === 'nlogn')) continue;
      const x = pts.map(p => m.f(p.n));
      const mx = x.reduce((s, v) => s + v, 0) / N;
      let sxx = 0, sxy = 0;
      for (let i = 0; i < N; i++) { sxx += (x[i] - mx) * (x[i] - mx); sxy += (x[i] - mx) * (y[i] - my); }
      if (sxx < 1e-12) continue;
      const a = sxy / sxx, b = my - a * mx;
      if (a <= 0) continue;
      let sse = 0;
      for (let i = 0; i < N; i++) { const e = y[i] - (a * x[i] + b); sse += e * e; }
      scored.push({ m, err: sse / sst });
    }
    if (!scored.length) return null;
    scored.sort((a, b) => a.err - b.err);
    let best = scored[0];
    for (const s of scored) {
      if (s.err <= best.err + 2e-5 && MODELS.indexOf(s.m) < MODELS.indexOf(best.m)) best = s;   // counts are exact, so only a tiny tolerance
    }
    return { label: best.m.label, id: best.m.id, err: best.err };
  }

  function chart(el, series, opts) {
    const o = Object.assign({ w: 640, h: 300, logY: false, yLabel: '' }, opts);
    const pad = { l: 58, r: 16, t: 14, b: 38 };
    const W = o.w, H = o.h;
    const all = series.flatMap(s => s.points).filter(p => p.y != null);
    if (!all.length) { el.innerHTML = '<div class="empty">No data yet</div>'; return; }
    const xs = all.map(p => p.x), ys = all.map(p => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const ty = v => o.logY ? Math.log10(Math.max(v, 1)) : v;
    const y1 = Math.max(...ys.map(ty)), y0 = o.logY ? 0 : 0;
    const logX = x0 > 0 && x1 / x0 > 16;           // sizes usually double: spread them out evenly
    const tx = x => logX ? Math.log(x) : x;
    const px = x => pad.l + (x1 === x0 ? 0.5 : (tx(x) - tx(x0)) / (tx(x1) - tx(x0))) * (W - pad.l - pad.r);
    const py = v => H - pad.b - ((ty(v) - y0) / ((y1 - y0) || 1)) * (H - pad.t - pad.b);
    const fmt = v => v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(v >= 1e4 ? 0 : 1) + 'k' : (+v.toFixed(v < 10 ? 2 : 0)) + '';
    let g = '';
    for (let i = 0; i <= 4; i++) {
      const frac = i / 4, yy = H - pad.b - frac * (H - pad.t - pad.b);
      const val = o.logY ? Math.pow(10, y0 + frac * (y1 - y0)) : y0 + frac * (y1 - y0);
      g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${yy}" y2="${yy}" class="grid"/><text x="${pad.l - 8}" y="${yy + 4}" class="tick" text-anchor="end">${fmt(val)}</text>`;
    }
    const xt = [...new Set(xs)].sort((a, b) => a - b);
    const every = Math.ceil(xt.length / 8);
    xt.forEach((x, i) => { if (i % every === 0 || i === xt.length - 1) g += `<text x="${px(x)}" y="${H - pad.b + 16}" class="tick" text-anchor="middle">${x}</text>`; });
    g += `<text x="${(pad.l + W - pad.r) / 2}" y="${H - 4}" class="axis" text-anchor="middle">input size n${logX ? ' (log scale)' : ''}</text>`;
    g += `<text transform="translate(12 ${(pad.t + H - pad.b) / 2}) rotate(-90)" class="axis" text-anchor="middle">${o.yLabel}${o.logY ? ' (log)' : ''}</text>`;
    series.forEach(s => {
      const pts = s.points.filter(p => p.y != null);
      if (!pts.length) return;
      g += `<polyline fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round" points="${pts.map(p => px(p.x) + ',' + py(p.y)).join(' ')}"/>`;
      pts.forEach(p => { g += `<circle cx="${px(p.x)}" cy="${py(p.y)}" r="4" fill="${s.color}"><title>${s.name}: n=${p.x}, ${fmt(p.y)}</title></circle>`; });
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Growth chart">${g}</svg>`;
  }

  return { fit, chart, MODELS };
});
