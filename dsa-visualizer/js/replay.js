/* replay.js — extras for a finished run: click a line to jump there, breakpoints, guess mode, video export. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const App = window.DSAApp, st = App.st, view = $('codeView');

  // ---------- line jump + breakpoints ----------
  const breaks = new Set();
  const paint = () => [...view.children].forEach(el => el.classList.toggle('bp', breaks.has(+el.dataset.l)));
  new MutationObserver(paint).observe(view, { childList: true });
  view.addEventListener('click', e => {
    const row = e.target.closest('.cl'); if (!row) return;
    const line = +row.dataset.l;
    if (e.target.classList.contains('gn')) { breaks.has(line) ? breaks.delete(line) : breaks.add(line); paint(); return; }
    // the next time this line runs after the current step, wrapping round to the first time
    const n = st.steps.length;
    for (let k = 1; k <= n; k++) {
      const i = (st.idx + k) % n;
      if (st.steps[i].line === line) { App.stop(); closeGuess(); App.go(i); return; }
    }
    App.toast('Line ' + line + ' did not run (or is past the animated steps).');
  });
  // playback pauses on arriving at a breakpoint line
  const isBreak = step => step && step.k === 'l' && breaks.has(step.line);

  // ---------- guess mode ----------
  let asking = false;
  const closeGuess = () => { asking = false; $('guess').classList.add('hidden'); };
  const plain = v => typeof v === 'number' || typeof v === 'boolean';
  function question() {
    const a = st.steps[st.idx], b = st.steps[st.idx + 1];
    if (!a || !b || a.stack.length !== b.stack.length) return null;
    for (const [name, v] of Object.entries(b.vars || {})) if (plain(v) && plain((a.vars || {})[name]) && a.vars[name] !== v) return { name, was: a.vars[name], is: v, line: a.line };
    return null;
  }
  function choices(q) {
    if (typeof q.is === 'boolean') return [true, false];
    const set = new Set([q.is]);
    for (const x of [q.was, q.is + 1, q.is - 1, q.was + q.is, q.is * 2, q.is + 2]) { if (set.size < 4) set.add(x); }
    return [...set].sort((x, y) => x - y);
  }
  // returns true when it put up a question instead of stepping
  function intercept() {
    if (!$('guessChk').checked || st.cmp || st.mode !== 'view') return false;
    if (asking) return true;
    const q = question(); if (!q) return false;
    asking = true; App.stop();
    const box = $('guess');
    box.innerHTML = `After line ${q.line}, what will <code>${esc(q.name)}</code> be? (now ${esc(q.was)})<div class="opts">${choices(q).map(c => `<button data-v="${c}">${c}</button>`).join('')}<button data-skip>Skip</button></div>`;
    box.classList.remove('hidden');
    box.scrollIntoView({ block: 'nearest' });
    box.onclick = e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      const next = () => { closeGuess(); App.go(st.idx + 1); };
      if (b.hasAttribute('data-skip')) { next(); return; }
      const right = b.dataset.v === String(q.is), res = window.DSAQuest.guessed(right);
      box.querySelectorAll('button').forEach(x => { x.disabled = true; if (x.dataset.v === String(q.is)) x.classList.add('right'); });
      if (!right) b.classList.add('wrong');
      box.insertAdjacentHTML('beforeend', `<div>${right ? `Correct! +${res.xp} XP · combo ${res.combo}` : `It becomes ${esc(q.is)}. Combo reset.`}</div>`);
      setTimeout(next, right ? 700 : 1500);
    };
    return true;
  }
  $('guessChk').onchange = () => { if (!$('guessChk').checked) closeGuess(); };
  $('bNext').addEventListener('click', e => { if (intercept()) e.stopImmediatePropagation(); }, true);
  document.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' && !/^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement.tagName) && intercept()) e.stopImmediatePropagation();
  }, true);
  ['bPrev', 'bFirst', 'bLast', 'scrub', 'runBtn', 'editBtn'].forEach(id => $(id).addEventListener('pointerdown', closeGuess));

  // ---------- video export ----------
  const MAX_FRAMES = 200;
  const show = v => {
    if (v === null || typeof v !== 'object') return String(v);
    if (v.t === 'a' || v.t === 's') return '[' + v.v.map(show).join(', ') + (v.n > v.v.length ? ', …' : '') + ']';
    if (v.t === 'm') return '{' + v.v.map(([k, x]) => show(k) + ': ' + show(x)).join(', ') + '}';
    if (v.t === 'o') return v.c + '(' + v.v.map(([k, x]) => k + '=' + show(x)).join(', ') + ')';
    return String(v.v === undefined ? '' : v.v);
  };
  function draw(g, W, H, steps, lines, i) {
    const s = steps[i], cut = (t, w) => { while (t.length > 1 && g.measureText(t).width > w) t = t.slice(0, -2) + '…'; return t; };
    g.fillStyle = '#1b1b1c'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffa116'; g.font = 'bold 26px sans-serif'; g.fillText('DSA Quest', 30, 44);
    g.fillStyle = '#9a9aa2'; g.font = '20px sans-serif'; g.fillText(`step ${i + 1} / ${steps.length}`, W - 190, 44);
    g.font = '18px Menlo, monospace';
    const rows = 24, from = Math.max(0, Math.min(lines.length - rows, s.line - 12));
    lines.slice(from, from + rows).forEach((line, k) => {
      const n = from + k + 1, y = 90 + k * 25;
      if (n === s.line) { g.fillStyle = '#3a2f16'; g.fillRect(20, y - 18, 700, 25); }
      g.fillStyle = '#6a6a72'; g.fillText(String(n).padStart(3), 30, y);
      g.fillStyle = '#e6e6e6'; g.fillText(cut(line.replace(/\t/g, '  '), 630), 80, y);
    });
    g.fillStyle = '#9a9aa2'; g.font = 'bold 16px sans-serif'; g.fillText('VARIABLES', 750, 90);
    g.font = '18px Menlo, monospace';
    Object.entries(s.vars || {}).slice(0, 18).forEach(([k, v], j) => {
      g.fillStyle = '#ffa116'; g.fillText(cut(k, 130), 750, 122 + j * 30);
      g.fillStyle = '#eff1f6'; g.fillText(cut(show(v), W - 920), 892, 122 + j * 30);
    });
  }
  // records in real time from a canvas; resolves to a video Blob
  async function record(onProgress, delay = 350) {
    const run = st.run;
    if (!run || !st.steps.length || st.cmp) throw new Error('Visualize a solution first, then export it.');
    const type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    if (!type) throw new Error('This browser cannot record video.');
    const steps = st.steps.slice(0, MAX_FRAMES), lines = run.code.split('\n');
    const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
    const g = c.getContext('2d');
    draw(g, c.width, c.height, steps, lines, 0);
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: type }), chunks = [];
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const stopped = new Promise(r => { rec.onstop = r; });
    rec.start();
    for (let i = 0; i < steps.length; i++) {
      draw(g, c.width, c.height, steps, lines, i);
      onProgress(i + 1, steps.length);
      await new Promise(r => setTimeout(r, i === steps.length - 1 ? 1200 : delay));
    }
    rec.stop(); await stopped;
    return new Blob(chunks, { type: type.split(';')[0] });
  }
  $('videoBtn').onclick = async () => {
    const btn = $('videoBtn'); btn.disabled = true; App.stop();
    try {
      const blob = await record((i, n) => { btn.textContent = `Recording ${i}/${n}`; });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'dry-run.' + (blob.type.includes('mp4') ? 'mp4' : 'webm'); a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch (e) { App.toast(e.message); }
    finally { btn.disabled = false; btn.textContent = '⤓ Video'; }
  };

  // ---------- offline app ----------
  // not on the helper's own page: that HTML carries the secret token and must not be cached
  if ('serviceWorker' in navigator && !window.DSA_HELPER && !window.DSA_BRIDGE) navigator.serviceWorker.register('sw.js').catch(() => {});

  window.DSAReplay = { isBreak, record };
})();
