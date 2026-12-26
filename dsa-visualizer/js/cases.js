/* cases.js — your own test cases, kept per question next to the built-in ones. "Run tests" runs both; only the built-in
   ones count for Submit. The list lives in the game state, so backup and sync carry it.
   The functions above the page part are pure and tested in tests/cases.test.js. */
(function (root) {
  'use strict';
  const PER_QUESTION = 20, TOTAL = 500, MAX = 20000;

  // a deleted case stays as { gone: true }, so another device does not bring it back
  const forQuestion = (list, q) => (list || []).filter(c => c.q === q && !c.gone).sort((a, b) => a.made - b.made || (a.id < b.id ? -1 : 1));
  function add(list, q, input, expected, now = Date.now(), id = 'c' + now.toString(36) + Math.random().toString(36).slice(2, 6)) {
    if (forQuestion(list, q).length >= PER_QUESTION) return null;
    const c = { id, q, input: String(input).slice(0, MAX), expected: String(expected).slice(0, MAX), gone: false, made: now, at: now };
    return { list: trim([...(list || []), c]), id };
  }
  const change = (list, id, fields, now = Date.now()) => (list || []).map(c => (c.id === id ? Object.assign({}, c, fields, { at: Math.max(now, c.at + 1) }) : c));
  const edit = (list, id, input, expected, now) => change(list, id, { input: String(input).slice(0, MAX), expected: String(expected).slice(0, MAX) }, now);
  const remove = (list, id, now) => change(list, id, { gone: true, input: '', expected: '' }, now);
  // over the limit, the notes about deleted cases go first, then the oldest cases
  const trim = list => (list.length <= TOTAL ? list : [...list].sort((a, b) => a.gone - b.gone || b.at - a.at).slice(0, TOTAL));

  // the later edit of each case wins. A restored backup (sync = false) also brings back what was deleted since.
  function merge(mine, theirs, sync = true, now = Date.now()) {
    const map = new Map((mine || []).map(c => [c.id, c]));
    for (const c of theirs || []) {
      const old = map.get(c.id);
      if (!old || c.at > old.at) map.set(c.id, !sync && old && c.gone ? old : c);
      else if (!sync && old.gone && !c.gone) map.set(c.id, Object.assign({}, c, { at: Math.max(now, old.at + 1) }));
    }
    return trim([...map.values()]);
  }

  const SHAPE = {
    int: ['a whole number, like 7', v => Number.isInteger(v)],
    str: ['text, like "abc"', v => typeof v === 'string'],
    'int[]': ['a list, like [1, 2, 3]', v => Array.isArray(v) && v.every(Number.isInteger)],
    'int[][]': ['a list of lists, like [[0, 1], [1, 2]]', v => Array.isArray(v) && v.every(r => Array.isArray(r) && r.every(Number.isInteger))],
    'str[]': ['a list of words, like ["ab", "cd"]', v => Array.isArray(v) && v.every(x => typeof x === 'string')],
    list: ['a list, like [1, 2, 3]', v => Array.isArray(v) && v.every(Number.isInteger)],
    tree: ['a tree as a list, like [3, 9, 20, null, null, 15, 7]', v => Array.isArray(v) && v.every(x => x === null || Number.isInteger(x))]
  };
  /** what is wrong with the values typed for a level, in plain words. '' when they fit. */
  function problem(level, args) {
    const names = level.params.map(p => p[0]);
    if (args.length !== names.length) return `This question takes ${names.length} value${names.length === 1 ? '' : 's'} (${names.join(', ')}), one per line. You gave ${args.length}.`;
    for (let i = 0; i < names.length; i++) {
      const shape = SHAPE[level.params[i][1]];
      if (shape && !shape[1](args[i])) return `${names[i]} should be ${shape[0]}.`;
    }
    return '';
  }

  const api = { forQuestion, add, edit, remove, merge, problem, SHAPE, PER_QUESTION, TOTAL };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.DSACases = api;

  // ---------- in the page: the row of cases above the input box ----------
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let picked = null, lastKey = '', typed = false, worked = null;   // typed: the expected answer was typed by you. worked: it was worked out by a test run
  const Quest = () => root.DSAQuest;

  function questionKey() {
    const App = root.DSAApp, level = Quest().current();
    if (level) return 'level:' + level.id;
    if (App.st.question) return App.st.question.id;
    return 'custom:' + (App.st.sols[App.st.active].entry[App.st.lang] || '');
  }
  api.mine = () => forQuestion(Quest().cases(), questionKey());
  // the correct answer may be worked out for you on a level, but not while a contest is running
  const canWorkOut = () => !!Quest().current() && !Quest().contest();

  function sync() {
    const key = questionKey();
    if (key !== lastKey) { lastKey = key; picked = null; typed = false; worked = null; }
    const c = picked && api.mine().find(x => x.id === picked);
    if (!c || c.input !== $('args').value) { picked = null; worked = null; }     // something else filled the box
  }
  function render() {
    if (!Quest() || !root.DSAApp) return;
    sync();
    const box = $('args').value, built = Quest().builtIn(), mine = api.mine(), at = picked ? -1 : built.findIndex(b => b.input === box);
    $('caseList').innerHTML = built.map((b, i) => `<button type="button" class="${i === at ? 'on' : ''}" aria-pressed="${i === at}" data-built="${i}">Case ${i + 1}</button>`).join('') +
      mine.map((c, i) => `<span class="mine${c.id === picked ? ' on' : ''}"><button type="button" aria-pressed="${c.id === picked}" data-mine="${esc(c.id)}">Mine ${i + 1}</button><button type="button" class="x" data-drop="${esc(c.id)}" aria-label="Delete my case ${i + 1}">✕</button></span>`).join('') +
      '<button type="button" class="add" data-addcase>+ Add test case</button>';
    $('expected').placeholder = canWorkOut() ? 'empty: Run tests works it out' : 'e.g. [0, 1]';
  }
  const store = list => { Quest().setCases(list); render(); };

  /** load one of your cases into the box. answer: what a test run worked out, shown but not saved. */
  api.pick = (id, answer) => {
    const c = api.mine().find(x => x.id === id); if (!c) return;
    picked = id; typed = false; worked = answer != null && !c.expected ? answer : null;
    $('args').value = c.input; $('expected').value = c.expected || worked || '';
    render(); root.DSAApp.refreshEntry();
  };
  function pickBuilt(i) {
    const b = Quest().builtIn()[i]; if (!b) return;
    picked = null; typed = false; worked = null;
    $('args').value = b.input; $('expected').value = b.expected || '';
    render(); root.DSAApp.refreshEntry();
  }
  function addCase() {
    sync();
    const input = $('args').value, copy = picked || Quest().builtIn().some(b => b.input === input);
    // the copied answer belongs to the copied input, so a copy starts without one
    const r = add(Quest().cases(), questionKey(), input, copy || (canWorkOut() && !typed) ? '' : $('expected').value.trim());
    if (!r) { root.DSAApp.toast(`That is the limit: ${PER_QUESTION} of your own cases per question.`); return; }
    Quest().setCases(r.list);
    Quest().showTab('t-case'); if (root.DSAMobile) root.DSAMobile.show('tests');
    api.pick(r.id);
    $('args').focus(); $('args').select();
  }

  $('args').addEventListener('focus', render); $('expected').addEventListener('focus', render);
  $('args').addEventListener('input', () => {
    const box = $('args').value;
    if (worked != null) { $('expected').value = ''; worked = null; }              // that answer was for the old input
    if (picked) { Quest().setCases(edit(Quest().cases(), picked, box, $('expected').value.trim())); return; }
    // a built-in answer must not judge an input you changed by hand
    const built = Quest().builtIn(), same = built.find(b => b.input === box);
    if (!typed && same) $('expected').value = same.expected || '';
    else if (!typed && built.some(b => b.expected && b.expected === $('expected').value)) $('expected').value = '';
    render();
  });
  $('expected').addEventListener('input', () => {
    typed = true; worked = null;
    if (picked) Quest().setCases(edit(Quest().cases(), picked, $('args').value, $('expected').value.trim()));
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-built],[data-mine],[data-drop],[data-addcase]'); if (!b) return;
    if (b.dataset.built) pickBuilt(+b.dataset.built);
    else if (b.dataset.mine) api.pick(b.dataset.mine);
    else if (b.dataset.drop) { const was = picked === b.dataset.drop; store(remove(Quest().cases(), b.dataset.drop)); if (was) pickBuilt(0); }
    else addCase();
  });

  api.render = render;
  render();
})(typeof window !== 'undefined' ? window : this);
