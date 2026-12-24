/* coach.js — after a dry run that fails: where it went wrong, what to check, and a button to jump there.
   Rule based, nothing leaves the browser. diagnose() is pure and tested in tests/coach.test.js. */
(function (root) {
  'use strict';

  const value = v => {
    if (v === null || typeof v !== 'object') return v;
    if (v.t === 'u') return undefined;
    if (v.t === 'n') return v.v;
    if (v.t === 'a') return v.v.map(value);
    return v;
  };
  const size = v => (typeof v === 'string' ? v.length : v && v.t === 'a' ? (v.n != null ? v.n : v.v.length) : null);
  const words = x => (typeof x === 'string' ? x : JSON.stringify(x) || '').replace(/[\[\]",]/g, ' ').trim().split(/\s+/).filter(Boolean);
  const show = x => { const s = JSON.stringify(x); return s === undefined ? 'nothing' : s.length > 60 ? s.slice(0, 59) + '…' : s; };
  const show_ = v => show(value(v));

  function parse(text) {
    const t = String(text).trim();
    try { return JSON.parse(t.replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null')); } catch (e) { return t; }
  }
  function same(got, want) {
    return JSON.stringify(got) === JSON.stringify(want) || words(got).join(' ').toLowerCase() === words(want).join(' ').toLowerCase();
  }

  // names used as name[index] on a source line
  const reads = line => [...line.matchAll(/([A-Za-z_]\w*)\s*(?:\[\s*([^\][]+?)\s*\]|\.(?:at|charAt)\(\s*([^()]+?)\s*\))/g)].map(m => [m[1], m[2] || m[3]]);
  const numbers = vars => Object.entries(vars || {}).filter(([, v]) => typeof v === 'number');
  const list = vars => numbers(vars).map(([k, v]) => `${k} = ${v}`).join(', ');

  function crash(run, lines) {
    const r = run.result, steps = r.steps, e = r.error, at = steps.length - 1, s = steps[at] || { line: e.line || 1, vars: {} };
    const src = (lines[s.line - 1] || '').trim(), tips = [];
    if (e.limit || /time limit|too many|step limit|timed out/i.test(e.message)) {
      const recent = steps.slice(-200), count = {};
      recent.forEach(x => { count[x.line] = (count[x.line] || 0) + 1; });
      const line = +Object.keys(count).sort((a, b) => count[b] - count[a])[0] || s.line;
      const seen = recent.filter(x => x.line === line), stuck = numbers(seen[0] && seen[0].vars)
        .filter(([k, v]) => new RegExp('\\b' + k + '\\b').test(lines[line - 1] || '') && seen.every(x => x.vars[k] === v)).map(([k]) => k);
      tips.push(`Line ${line} keeps running and the program never finishes.`);
      tips.push(stuck.length ? `\`${stuck.join('`, `')}\` does not change there. Which line should move it forward?` : 'Check the condition that should end this loop or recursion: can it ever become false?');
      return { kind: 'endless', title: 'It never stops', line, step: at, tips };
    }
    if (/index|out of (range|bounds)|bounds/i.test(e.message)) {
      for (const [name, idx] of reads(src)) {
        const n = size(s.vars[name]);
        if (n != null) tips.push(`\`${name}\` has ${n} item${n === 1 ? '' : 's'}, so valid positions are 0 to ${n - 1}. Here you read \`${name}[${idx}]\`.`);
      }
      tips.push(`At that moment: ${list(s.vars) || 'no numbers in scope'}.`, 'Check the loop limit (`<` or `<=`) and any `i + 1` or `i - 1`.');
      return { kind: 'range', title: 'You read past the end of a list', line: s.line, step: at, tips };
    }
    const kind = /null|none|nullptr|segmentation/i.test(e.message) ? 'null' : /zero/i.test(e.message) ? 'zero'
      : /recursion|stack overflow|maximum.*depth/i.test(e.message) ? 'recursion' : /key/i.test(e.message) ? 'key' : 'crash';
    if (kind === 'null') tips.push('Something is empty (null / None) and the code used it anyway.', 'Before `.next`, `.left` or `.val`, check that the node exists.');
    else if (kind === 'zero') tips.push('A number was divided by zero.', 'Check the divisor before dividing.');
    else if (kind === 'recursion') tips.push('The function keeps calling itself.', 'What is the smallest input? Return for it before calling again.');
    else if (kind === 'key') tips.push('You asked a map for a key it does not have.', 'Check that the key exists first, or give a default.');
    else tips.push('Read the message, then look at the variables on the last step.');
    if (list(s.vars)) tips.push(`At that moment: ${list(s.vars)}.`);
    return { kind, title: e.message.split('\n')[0].slice(0, 120), line: s.line, step: at, tips };
  }

  function wrong(run, lines, got, want) {
    const steps = run.result.steps, last = steps.length - 1, s = steps[last] || { line: 1, vars: {} }, tips = [];
    // the step where the variable you returned last changed
    let step = last, name = null;
    for (const k of Object.keys(s.vars || {})) {
      if (show_(s.vars[k]) !== show(got)) continue;
      let i = last;
      while (i > 0 && steps[i - 1].vars && show_(steps[i - 1].vars[k]) === show(got)) i--;
      if (name === null || i < step) { step = i; name = k; }
      break;
    }
    const empty = got === 0 || got === -1 || got === false || got === '' || got === null || got === undefined || (Array.isArray(got) && !got.length);
    let kind = 'wrong';
    const is = k => { kind = k; return true; };
    if (typeof got === 'number' && typeof want === 'number' && Math.abs(got - want) === 1 && is('offbyone')) tips.push('You are off by exactly one. Check where counting starts, and `<` against `<=`.');
    else if (Array.isArray(got) && Array.isArray(want) && got.length === want.length && words(got).sort().join() === words(want).sort().join() && is('order')) tips.push('You have the right values in the wrong order.');
    else if (Array.isArray(got) && Array.isArray(want) && got.length !== want.length && is('length')) tips.push(`Your answer has ${got.length} item(s), it should have ${want.length}.`);
    else if (typeof want === 'boolean' && is('boolean')) tips.push(`It should say ${want}. Find which check ${want ? 'rejected this input too early' : 'let this input through'}.`);
    else if (empty && is('neverset')) tips.push('You returned the starting value: the line that should change the answer never did its job.');

    if (!run.result.truncated) {
      const ran = new Set(steps.map(x => x.line));
      const skipped = lines.map((t, i) => [t.trim(), i + 1]).filter(([t, n]) => !ran.has(n) && /^(return\b|[\w\][.]+\s*([-+*/]?=[^=]|\+\+|--)|\w+\.(push|add|append|put|insert)\w*\()/.test(t)
        && !/your code here/.test(t));
      // the very last "return nothing" line of a starter not running is normal
      const useful = skipped.filter(([t]) => !/^return\s*(\{\}|\[\]|-1|0|false|False|null|None|nullptr|"")?\s*;?$/.test(t));
      if (useful.length) tips.push(`Line ${useful[0][1]} never ran: \`${useful[0][0].slice(0, 60)}\`. Is the condition above it ever true?`);
      // list positions that no index ever reached
      for (const [arr, idx] of lines.flatMap(reads)) {
        if (!/^[A-Za-z_]\w*$/.test(idx)) continue;
        const n = Math.max(-1, ...steps.map(x => size((x.vars || {})[arr]) ?? -1));
        const seen = steps.map(x => (x.vars || {})[idx]).filter(v => typeof v === 'number');
        if (n > 1 && seen.length && Math.max(...seen) < n - 1) { tips.push(`\`${idx}\` only reached ${Math.max(...seen)}, but the last position of \`${arr}\` is ${n - 1}. Did the loop stop too soon, or return too early?`); break; }
      }
    }
    if (name) tips.push(`\`${name}\` got its final value at step ${step + 1}. Step through from just before it.`);
    else tips.push('Step through and stop at the first value that is not what you would write by hand.');
    return { kind, title: `Returned ${show(got)}, expected ${show(want)}`, line: (steps[step] || s).line, step, tips };
  }

  /** null when there is nothing to report: the run finished and matched, or there is no expected answer. */
  function diagnose(run, expected) {
    const r = run.result, lines = run.code.split('\n');
    if (r.error) return crash(run, lines);
    if (!String(expected || '').trim() || !r.steps.length) return null;
    const got = value(r.result), want = parse(expected);
    return same(got, want) ? null : wrong(run, lines, got, want);
  }

  const api = { diagnose };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // ---------- the panel under the dry run ----------
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const rich = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
  const unmark = () => document.querySelectorAll('#codeView .fail').forEach(el => el.classList.remove('fail'));

  function hide() { $('coach').classList.add('hidden'); unmark(); }
  function show_panel(run) {
    hide();
    const d = diagnose(run, $('expected').value);
    if (!d) return;
    const level = window.DSAQuest && window.DSAQuest.current(), box = $('coach');
    const contest = level && !$('levelInfo').querySelector('#hintBtn') && /Contest problem/.test($('levelInfo').textContent);
    const compare = level && !contest && window.DSARaceData.forLevel(level);
    const small = !contest && window.DSAShrink && window.DSAShrink.oracle();
    // the notebook: what went wrong, on which question
    const q = level ? { id: level.id, title: level.title } : window.DSAApp.st.question;
    const replay = window.DSAShrink && window.DSAShrink.replaying;
    if (replay) window.DSAShrink.replaying = false;
    if (q && window.DSAQuest && !replay) window.DSAQuest.mistake({ kind: d.kind, id: level ? level.id : '', title: q.title });
    box.innerHTML = `<div class="coach-h"><b>✖ ${esc(d.title)}</b><button data-coach="x" aria-label="Close">✕</button></div>` +
      `<ul>${d.tips.map(t => `<li>${rich(t)}</li>`).join('')}</ul><div class="coach-b">` +
      `<button class="primary" data-coach="jump">Show where (line ${d.line})</button>` +
      (level && !contest ? '<button data-coach="hint">Hint: how to solve it</button>' : '') +
      (small ? '<button data-coach="shrink">Find a smaller failing input</button>' : '') +
      (compare ? `<button data-race="${compare}">Compare data structures</button>` : '') + '</div>';
    box.classList.remove('hidden');
    box.onclick = e => {
      const what = (e.target.closest('[data-coach]') || { dataset: {} }).dataset.coach;
      if (what === 'x') hide();
      else if (what === 'shrink') window.DSAShrink.run(e.target.closest('[data-coach]'));
      else if (what === 'jump') {
        window.DSAApp.stop(); window.DSAApp.go(d.step); unmark();
        const row = document.querySelector(`#codeView .cl[data-l="${d.line}"]`);
        if (row) { row.classList.add('fail'); row.scrollIntoView({ block: 'nearest' }); }
      } else if (what === 'hint') {
        window.DSAQuest.showTab('t-problem');
        if (window.DSAMobile) window.DSAMobile.show('side');
        const b = $('hintBtn'); if (b) { b.click(); }
        const hints = document.querySelectorAll('#levelInfo .hintbox'); if (hints.length) hints[hints.length - 1].scrollIntoView({ block: 'nearest' });
      }
    };
  }
  root.DSACoach = { diagnose, show: show_panel, hide };
})(typeof window !== 'undefined' ? window : this);
