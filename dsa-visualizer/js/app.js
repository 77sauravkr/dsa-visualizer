/* app.js — UI wiring */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const COLORS = ['#38bdf8', '#f472b6'];
  const LANGS = [['cpp', 'C++'], ['java', 'Java'], ['py', 'Python']];
  const LANG_NAME = { cpp: 'C++', java: 'Java', py: 'Python' };
  const { fmt } = window.DSAFmt;
  const PH_HTML = document.getElementById('placeholder').innerHTML;   // first-run guide, restored when no run is shown
  const lit = window.DSALiteral.parse;   // never eval: input text can come from a share link
  const RUNNER_NAME = { local: 'My PC', online: 'Server', browser: 'Browser' };
  const RUNNER_TIP = { local: 'Run on your computer (needs the helper)', online: 'Run on the online server, nothing to install', browser: 'Run Python inside this tab' };
  const helperMsg = () => ({
    online: 'The online server is not answering yet. It sleeps when idle and needs up to a minute to wake: wait a little and press the button again.',
    local: 'Your computer\'s helper is not connected. In a terminal, run  node helper/server.js  and open the link it prints (or paste its token under Saved & settings).',
    browser: 'Python could not be started in this browser. Check your internet connection, or switch to Server or My PC.'
  })[DSAHelper.mode];
  const blankSol = (label, codes) => ({ label, codes, entry: {}, fns: {}, meta: {} });

  const TEMPLATE_B = {
    cpp: '// paste your second solution here\nclass Solution {\npublic:\n    int solve() {\n        return 0;\n    }\n};\n',
    java: '// paste your second solution here\nclass Solution {\n    public int solve() {\n        return 0;\n    }\n}\n',
    py: '# paste your second solution here\nclass Solution:\n    def solve(self):\n        return 0\n'
  };

  const st = {
    sols: [blankSol('Solution A', { cpp: '', java: '', py: '' }), null],
    lang: 'cpp', active: 0, mode: 'edit',
    run: null, runs: [null, null], steps: [], idx: 0, playing: false, timer: null,
    probe: [null, null], metric: 'ops', helperOk: false, helperInfo: null, exampleEntry: null, fromLink: false, question: null
  };
  const cur = () => st.sols[st.active];
  const code = (sol = cur()) => sol.codes[st.lang] || '';

  // ---------------- editor ----------------
  const editor = $('editor'), gutter = $('gutter');
  function updateGutter() {
    const n = editor.value.split('\n').length;
    let s = ''; for (let i = 1; i <= n; i++) s += i + '\n';
    gutter.textContent = s;
    gutter.scrollTop = editor.scrollTop;
  }
  editor.addEventListener('input', () => { cur().codes[st.lang] = editor.value; updateGutter(); scheduleEntryRefresh(); if (window.DSAQuest) window.DSAQuest.onEdit(); });
  editor.addEventListener('scroll', () => { gutter.scrollTop = editor.scrollTop; });
  editor.addEventListener('keydown', e => {
    if (e.key === 'Tab') { e.preventDefault(); editor.setRangeText('  ', editor.selectionStart, editor.selectionEnd, 'end'); editor.dispatchEvent(new Event('input')); }
  });
  let entryTimer;
  function scheduleEntryRefresh() { clearTimeout(entryTimer); entryTimer = setTimeout(refreshEntry, 450); }

  // LeetCode "design" input: first value = operation names, second = their argument lists. Returns the class name (first operation).
  function designClass() {
    try {
      const v = parseArgs($('args').value).lits.map(lit);
      if (v.length >= 2 && Array.isArray(v[0]) && v[0].length && v[0].every(x => typeof x === 'string') && Array.isArray(v[1]) && v[1].every(Array.isArray) && v[0].length === v[1].length) return v[0][0];
    } catch (e) { /* not design input */ }
    return null;
  }
  // a main() that reads the keyboard is a whole program: the Input box becomes its stdin
  const READS_INPUT = /\b(cin|scanf|getline|gets|fgets|getchar|Scanner|BufferedReader|System\.in|readLine|input|raw_input|stdin)\b/;
  const isProgram = (sol, lang) => ((sol.meta[lang] || {}).functions || []).some(f => f.program) && READS_INPUT.test(sol.codes[lang] || '');
  // pick the function the user most likely wants to call: defined once, never called (not a helper / recursive)
  function pickEntry(fns, src) {
    fns = fns.filter(f => f !== 'main');               // main is only chosen on purpose, as a whole program
    const uncalled = fns.filter(f => (src.match(new RegExp('\\b' + f + '\\s*\\(', 'g')) || []).length <= 1);
    return uncalled[0] || fns[0] || '';
  }
  // parse a solution for the current language: fills meta / function list / entry. Returns an error message or null.
  async function analyze(sol, lang = st.lang) {
    const src = sol.codes[lang] || '';
    if (!st.helperOk) { sol.fns[lang] = []; sol.meta[lang] = null; return null; }
    try {
      const r = await DSAHelper.analyze(lang, src);
      if (r.error) { sol.fns[lang] = []; return r.error; }
      sol.meta[lang] = { indexMap: r.indexMap || {}, functions: r.functions };
      sol.fns[lang] = [...new Set(r.functions.map(f => f.name))];
      return r.hasError ? 'The code has a syntax error — the compiler will show the details when you press Visualize.' : null;
    } catch (e) { sol.fns[lang] = []; return e.message; }
  }
  async function refreshEntry() {
    const sol = cur(), lang = st.lang;
    const msg = await analyze(sol, lang);
    if (lang !== st.lang || sol !== cur()) return;
    showErr(msg);
    const fns = sol.fns[lang] || [];
    const dc = designClass();                      // input is ["LRUCache","put",...] + [[2],[1,1],...]: drive that class
    if (dc && fns.includes(dc)) sol.entry[lang] = dc;
    else if (isProgram(sol, lang)) sol.entry[lang] = 'main';
    else if (!fns.includes(sol.entry[lang])) sol.entry[lang] = (st.exampleEntry && fns.includes(st.exampleEntry)) ? st.exampleEntry : pickEntry(fns, code(sol));
    const sel = $('entrySel');
    sel.innerHTML = fns.map(f => `<option>${esc(f)}</option>`).join('') || '<option value="">—</option>';
    sel.value = sol.entry[lang] || '';
    if (window.DSACases && window.DSACases.render) window.DSACases.render();
    const prog = sol.entry[lang] === 'main' && isProgram(sol, lang);
    $('argsHint').innerHTML = prog ? 'your program reads this as keyboard input (cin / Scanner), exactly as typed' : 'paste it any way: <code>nums = [2,7,11,15], target = 9</code> or one value per line';
    return msg;
  }
  function showErr(msg) { const e = $('codeErr'); if (msg) { e.textContent = msg; e.classList.remove('hidden'); } else e.classList.add('hidden'); }
  $('args').addEventListener('input', scheduleEntryRefresh);
  $('entrySel').addEventListener('change', e => { cur().entry[st.lang] = e.target.value; });

  // ---------------- language + tabs ----------------
  function renderLangs() {
    renderRunSw();
    $('langs').innerHTML = '';
    LANGS.forEach(([id, name]) => {
      const b = document.createElement('button');
      b.textContent = name; b.className = st.lang === id ? 'on' : '';
      if (DSAHelper.mode === 'browser' && id !== 'py') { b.title = 'Needs the Server or My PC'; b.classList.add('off'); }
      b.onclick = () => setLang(id);
      $('langs').append(b);
    });
  }
  async function setLang(l) {
    if (l === st.lang) return;
    stop(); st.lang = l; leaveView(true); st.probe = [null, null]; $('probeOut').classList.add('hidden');
    renderLangs(); loadEditor();
    if (!st.helperOk) showErr(helperMsg());
    await refreshEntry();
  }
  function loadEditor() {
    editor.value = code(); updateGutter();
    editor.placeholder = '';
  }
  function renderTabs() {
    const t = $('tabs'); t.innerHTML = '';
    st.sols.forEach((s, i) => {
      if (!s) return;
      const b = document.createElement('button');
      b.className = 'tab' + (i === st.active ? ' on' : '');
      b.innerHTML = `<i style="background:${COLORS[i]}"></i>${esc(s.label)}`;
      b.onclick = () => switchTab(i);
      t.append(b);
    });
    if (!st.sols[1]) {
      const add = document.createElement('button');
      add.className = 'tab add'; add.textContent = '+ Add solution to compare';
      add.onclick = () => { st.sols[1] = blankSol('Solution B', Object.assign({}, TEMPLATE_B)); renderTabs(); switchTab(1); };
      t.append(add);
    }
  }
  function switchTab(i) { stop(); st.active = i; leaveView(); loadEditor(); renderTabs(); refreshEntry(); }

  // ---------------- examples ----------------
  const exSel = $('exampleSel');
  exSel.innerHTML = DSA_EXAMPLES.map((e, i) => `<option value="${i}">${esc(e.name)}</option>`).join('');
  exSel.addEventListener('change', () => loadExample(+exSel.value));
  async function loadExample(i) {
    const ex = DSA_EXAMPLES[i];
    probEx = []; if (window.DSAQuest) window.DSAQuest.leaveLevel();
    st.question = { id: 'example:' + ex.name, title: ex.name };
    stop(); st.runs = [null, null]; st.probe = [null, null]; st.run = null; st.exampleEntry = ex.entry; $('probInfo').classList.add('hidden');
    st.sols[0] = blankSol(ex.a.label, { cpp: ex.a.cpp, java: ex.a.java, py: ex.a.py || '' });
    st.sols[1] = ex.b ? blankSol(ex.b.label, { cpp: ex.b.cpp, java: ex.b.java, py: ex.b.py || '' }) : null;
    $('args').value = ex.args; $('expected').value = ex.expected || '';
    $('gen').value = ex.gen; $('sizes').value = ex.sizes;
    st.active = 0;
    $('probeOut').classList.add('hidden');
    $('stats').innerHTML = '<div class="empty">Run a visualization to see operation counts, memory and time.</div>';
    leaveView(true); loadEditor(); renderTabs();
    await refreshEntry();
  }
  exSel.addEventListener('change', () => view('code'));
  // a solved problem from the library: brute force and best solution side by side, with its tests as examples
  async function loadSolved(x, item) {
    if (window.DSAQuest) { window.DSAQuest.leaveLevel(); window.DSAQuest.showTab('t-problem'); }
    if (st.lang === 'py') { st.lang = 'cpp'; renderLangs(); toast('These solutions are in C++ and Java. Switched to C++.'); }
    stop(); st.runs = [null, null]; st.probe = [null, null]; st.run = null; st.exampleEntry = item.entry; $('probeOut').classList.add('hidden');
    const time = k => (item.time[k] ? ' · ' + item.time[k] : '');
    st.sols[0] = blankSol('Brute force' + time('brute'), { cpp: item.brute.cpp, java: item.brute.java, py: '' });
    st.sols[1] = blankSol('Best' + time('optimal'), { cpp: item.optimal.cpp, java: item.optimal.java, py: '' });
    st.active = 1;
    st.question = { id: 'solved:' + x.id, title: x.title, url: x.url, difficulty: x.difficulty, statement: item.text };
    renderProblem({ url: x.url, title: x.title, difficulty: x.difficulty, entry: item.entry, statement: item.text, open: true, examples: item.tests.map(([args, expected]) => ({ args: [args], expected })) });
    setExample(0);
    $('gen').value = item.gen; $('sizes').value = item.sizes;
    view('code'); leaveView(true); loadEditor(); renderTabs();
    await refreshEntry();
  }

  // ---------------- problem link ----------------
  let probEx = [];
  function setExample(i) {
    const e = probEx[i]; if (!e) return;
    $('args').value = e.stdin != null ? e.stdin : e.args.join('\n'); $('expected').value = e.expected || '';
    stop(); st.runs = [null, null]; st.run = null; leaveView(true);
  }
  function renderProblem(p) {
    probEx = p.examples || [];
    const box = $('probInfo');
    const opts = probEx.length > 1 ? `<label class="pn">Example <select id="probEx">${probEx.map((_, i) => `<option value="${i}">${i + 1}</option>`).join('')}</select></label>` : '';
    box.innerHTML = `<div class="pt"><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>` +
      (p.difficulty ? `<span class="diff">${esc(p.difficulty)}</span>` : '') +
      (p.entry ? `<span class="pn">function <code>${esc(p.entry)}</code></span>` : '') + opts + '</div>' +
      (p.note ? `<div class="warn">${esc(p.note)}</div>` : '') +
      (p.statement ? `<details${p.open ? ' open' : ''}><summary>Problem statement</summary><pre>${esc(p.statement)}</pre></details>` : '');
    box.classList.remove('hidden');
    const sel = $('probEx'); if (sel) sel.onchange = () => setExample(+sel.value);
  }
  async function fetchProblem(ev, keepCode) {
    if (ev) ev.preventDefault();
    const url = $('probUrl').value.trim(); if (!url) return;
    if (!await ensureRunner()) return;
    const btn = $('probFetch'); btn.disabled = true; btn.textContent = 'Fetching…';
    try {
      const p = await DSAHelper.problem(url);
      if (p.error) { showErr(p.error); return; }
      stop(); st.runs = [null, null]; st.probe = [null, null]; st.run = null; $('probeOut').classList.add('hidden');
      st.exampleEntry = p.entry || null;
      if (window.DSAQuest) { window.DSAQuest.leaveLevel(); window.DSAQuest.showTab('t-problem'); }
      // a page without starter code (not LeetCode) keeps whatever is in the editor
      if (!keepCode && (p.starter.cpp || p.starter.java || p.starter.py)) {
        st.sols[0] = blankSol(p.title, { cpp: p.starter.cpp, java: p.starter.java, py: p.starter.py || '' }); st.sols[1] = null; st.active = 0;
      }
      st.question = { id: 'url:' + p.url, title: p.title, url: p.url, difficulty: p.difficulty || '', statement: p.statement || '' };
      renderProblem(p);
      setExample(0);
      view('side');
      if (!probEx.length) { $('args').value = ''; $('expected').value = ''; }
      $('gen').value = p.gen || ''; $('sizes').value = p.gen ? '8, 16, 32, 64, 128, 256, 512' : '';
      leaveView(true); loadEditor(); renderTabs();
      await refreshEntry();
    } catch (e) { showErr(e.message); }
    finally { btn.disabled = false; btn.textContent = 'Fetch'; }
  }
  $('probForm').addEventListener('submit', fetchProblem);

  // ---------------- code view ----------------
  const KW = {
    cpp: 'return|if|else|for|while|do|break|continue|const|new|class|struct|public|private|switch|case|default|throw|try|catch|true|false|nullptr|auto|int|long|bool|char|double|float|void|string|vector|unordered_map|map|set|unordered_set|using|namespace|static|template|typename|include|size_t',
    java: 'return|if|else|for|while|do|break|continue|final|new|class|public|private|static|switch|case|default|throw|throws|try|catch|finally|true|false|null|int|long|boolean|char|double|float|void|String|List|Map|Set|import|this',
    py: 'def|return|if|elif|else|for|while|break|continue|class|import|from|as|in|not|and|or|is|None|True|False|try|except|finally|raise|with|pass|lambda|yield|global|nonlocal|assert|del|self'
  };
  function highlight(line, lang) {
    const cmt = lang === 'py' ? '#.*$' : '\\/\\/.*$|#.*$';          // // is floor division in Python
    const re = new RegExp('(' + cmt + ')|("(?:[^"\\\\]|\\\\.)*"|\'(?:[^\'\\\\]|\\\\.)*\'|`(?:[^`\\\\]|\\\\.)*`)|\\b(' + (KW[lang] || KW.cpp) + ')\\b|\\b(\\d+(?:\\.\\d+)?)\\b', 'g');
    let out = '', last = 0, m;
    while ((m = re.exec(line))) {
      out += esc(line.slice(last, m.index));
      const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : 'n';
      out += `<span class="t-${cls}">${esc(m[0])}</span>`;
      last = m.index + m[0].length;
      if (m[0] === '') re.lastIndex++;
    }
    return out + esc(line.slice(last));
  }
  function buildCodeView(run, cv = $('codeView')) {
    const lines = run.code.split('\n');
    const hits = run.result.stats.hits || {}, max = Math.max(1, ...Object.values(hits));
    cv.innerHTML = lines.map((l, i) => {
      const h = hits[i + 1] || 0;
      const w = h ? Math.max(6, Math.log(h + 1) / Math.log(max + 1) * 100) : 0;
      return `<div class="cl" data-l="${i + 1}"><span class="gn">${i + 1}</span><span class="gt">${highlight(l, run.lang) || ' '}</span>` +
        `<span class="heat" title="executed ${h.toLocaleString()}×"><i style="width:${w}%"></i>${h ? `<em>${h.toLocaleString()}×</em>` : ''}</span></div>`;
    }).join('');
    cv._lines = [...cv.children]; cv._cur = null;
  }
  function setActiveLine(line, cv = $('codeView')) {
    if (!cv._lines) return;
    if (cv._cur) cv._cur.classList.remove('active');
    const e = cv._lines[line - 1];
    if (e) {
      e.classList.add('active'); cv._cur = e;
      const top = e.offsetTop, h = cv.clientHeight;
      if (top < cv.scrollTop + 20 || top > cv.scrollTop + h - 40) cv.scrollTo({ top: Math.max(0, top - h / 3), behavior: 'smooth' });
    }
  }
  function enterView() {
    st.mode = 'view';
    $('editorBox').classList.add('hidden'); $('codeView').classList.remove('hidden');
    $('editBtn').classList.remove('hidden');
    $('viz').classList.remove('hidden'); $('placeholder').classList.add('hidden');
  }
  function leaveView(reset) {
    stop();
    if (window.DSACoach) window.DSACoach.hide();
    if (st.cmp) { st.cmp = null; document.body.classList.remove('comparing'); $('cmp').classList.add('hidden'); $('cmp').innerHTML = ''; reset = true; }
    st.mode = 'edit';
    $('editorBox').classList.remove('hidden'); $('codeView').classList.add('hidden');
    $('editBtn').classList.add('hidden');
    if (reset || !st.runs[st.active] || st.runs[st.active].lang !== st.lang) {
      $('viz').classList.add('hidden'); $('placeholder').classList.remove('hidden');
      $('placeholder').innerHTML = PH_HTML;
      $('stepInfo').textContent = 'no run yet'; $('banner').classList.add('hidden'); $('logs').classList.add('hidden');
      $('scrub').max = 0;
    }
  }
  $('editBtn').onclick = () => leaveView(true);
  function showError(msg) { showErr(msg); view('code'); }   // the error box lives on the Code screen

  // ---------------- run + playback ----------------
  // Accepts every way people write test input: one value per line, "nums = [1,2], target = 9", "Input: s = "abc"",
  // several values on one line, and bare words (abc -> "abc").
  function splitTop(s) {
    const out = []; let depth = 0, q = null, cur = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { cur += c; if (c === '\\') cur += s[++i] || ''; else if (c === q) q = null; continue; }
      if (c === '"' || c === "'") { q = c; cur += c; continue; }
      if ('[({'.includes(c)) depth++; else if ('])}'.includes(c)) depth--;
      if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += c;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  const NUM = /^-?\d+(\.\d+)?$/;
  // Returns the argument literals plus whether the text looked like keyboard input (bare numbers/words, no names or brackets),
  // which is how Coding Ninjas and many judges print samples.
  function parseArgs(text) {
    const vals = []; let bare = 0, other = 0;
    for (let line of text.split('\n')) {
      line = line.trim().replace(/^input\s*:\s*/i, '');
      if (!line) continue;
      const toks = line.split(/\s+/);
      if (toks.length > 1 && toks.every(t => NUM.test(t))) { vals.push('[' + toks.join(',') + ']'); bare++; continue; }   // "1 2 3" -> array
      if (NUM.test(line)) { vals.push(line); bare++; continue; }
      for (let part of splitTop(line)) {
        const named = /^[A-Za-z_]\w*(?:\[\])*\s*=\s*(?!=)/.test(part);
        part = part.replace(/^[A-Za-z_]\w*(?:\[\])*\s*=\s*(?!=)/, '').trim();
        if (part) { vals.push(part); other++; if (!named && !/^[\[{"']/.test(part)) bare++; }
      }
    }
    const lits = vals.map(v => { try { lit(v); return v; } catch (e) { return JSON.stringify(v.replace(/^["']|["']$/g, '')); } });
    return { lits, stdin: bare > 0 && bare === vals.length };
  }
  // keyboard-style input lists the count first ("9" then the 9 numbers); the function may want (arr, n) or (n, arr):
  // hand arrays to array parameters and scalars to scalar parameters, each in the order they appear
  const isArrayParam = p => /vector|\[\]|\*|List|Array/.test(p.type || '') || p.array;
  function orderByParams(lits, fn) {
    if (!fn || !fn.params || fn.params.length !== lits.length) return lits;
    const arrs = lits.filter(v => v.startsWith('[')), sc = lits.filter(v => !v.startsWith('['));
    if (fn.params.filter(isArrayParam).length !== arrs.length) return lits;
    return fn.params.map(p => isArrayParam(p) ? arrs.shift() : sc.shift());
  }

  // choose the function / class / program to run for a solution (the current one also refreshes the dropdown)
  async function entryFor(sol, lang) {
    if (sol === cur()) return refreshEntry();
    const msg = await analyze(sol, lang);
    const fns = sol.fns[lang] || [];
    const dc = designClass();
    if (dc && fns.includes(dc)) sol.entry[lang] = dc;
    else if (isProgram(sol, lang)) sol.entry[lang] = 'main';
    else if (!fns.includes(sol.entry[lang])) sol.entry[lang] = (st.exampleEntry && fns.includes(st.exampleEntry)) ? st.exampleEntry : pickEntry(fns, code(sol));
    return msg;
  }
  // compile and run one solution on the current input. Returns { run } or { error }.
  async function execSolution(sol, lang, btn, label) {
    const name = LANG_NAME[lang];
    const msg = await entryFor(sol, lang);
    const entry = sol.entry[lang];
    if (!entry) return { error: (label ? label + ': ' : '') + (msg || 'No function found in your ' + name + ' code. Write a function (or a class Solution method) that takes the input and returns the answer.') };
    const src = sol.codes[lang] || '';
    let args;
    try {
      const fn = ((sol.meta[lang] || {}).functions || []).find(f => f.name === entry);
      if (fn && fn.program) args = [$('args').value.replace(/\r/g, '')];        // whole program: the text is its keyboard input, untouched
      else {
        const pa = parseArgs($('args').value);
        args = (pa.stdin ? orderByParams(pa.lits, fn) : pa.lits).map(lit);
      }
    } catch (e) { return { error: 'Could not read the input: ' + e.message }; }
    btn.textContent = (label ? label + ': ' : '') + (DSAHelper.mode === 'browser' ? 'Running…' : DSAHelper.mode === 'online' && lang !== 'py' ? 'Compiling… (new code takes ~20 s online)' : 'Compiling…');
    const result = await DSAHelper.run({ lang, code: src, entry, args, mode: 'trace', timeRaw: true });
    if (result.compileError) return { error: (label ? label + ': ' : '') + name + ' compile error — ' + result.compileError.message };
    return { run: { code: src, lang, meta: { indexMap: (sol.meta[lang] && sol.meta[lang].indexMap) || {} }, result, entry } };
  }

  async function visualize() {
    const sol = cur(), lang = st.lang;
    const btn = $('runBtn'); btn.disabled = true; btn.textContent = 'Running…';
    try {
      if (!allowRun() || !await ensureRunner()) return;
      const r = await execSolution(sol, lang, btn);
      if (r.error) { showError(r.error); return; }
      showErr(null);
      st.runs[st.active] = r.run; st.run = r.run;
      load(r.run);
    } catch (e) { showErr(e.message); }
    finally { btn.disabled = false; btn.textContent = '▶ Visualize'; }
  }
  $('runBtn').onclick = visualize;
  // the empty dry-run screen has its own run button (phones show one screen at a time)
  $('placeholder').addEventListener('click', e => { if (e.target.closest('[data-run]') && !$('runBtn').disabled) visualize(); });

  function load(run) {
    if (window.DSAQuest) window.DSAQuest.showTab('t-run');
    view('stage');
    const r = run.result;
    let last = null;                       // steps without their own snapshot reuse the previous one
    st.steps = r.steps.map(s => { if (s.vars) last = s.vars; else s.vars = last || {}; return s; });
    st.lines = run.code.split('\n');
    if (window.DSACoach) window.DSACoach.hide();
    enterView();
    buildCodeView(run);
    DSAViz.clear();
    renderStats(run);
    renderLogs(r);
    if (!st.steps.length) {
      $('stepInfo').textContent = r.error ? 'error' : 'no steps';
      $('viz').classList.add('hidden'); $('placeholder').classList.remove('hidden');
      $('placeholder').innerHTML = `<div class="ph-big">${r.error ? 'Your code stopped with an error' : 'Nothing to show'}</div><p>${esc(r.error ? r.error.message : '')}</p>`;
      return;
    }
    $('scrub').max = st.steps.length - 1;
    go(0);
    if (window.DSACoach) window.DSACoach.show(run);
  }

  const view = v => { if (window.DSAMobile) window.DSAMobile.show(v); };   // phones show one screen at a time
  function go(i) {
    const n = st.steps.length;
    if (!n) return;
    st.idx = Math.max(0, Math.min(n - 1, i));
    if (st.cmp) { renderCmp(); return; }
    const s = st.steps[st.idx], prev = st.idx > 0 ? st.steps[st.idx - 1] : null;
    DSAViz.render(s, prev, { meta: st.run.meta, lines: st.lines, index: st.idx, total: n });
    setActiveLine(s.line);
    $('scrub').value = st.idx;
    const r = st.run.result;
    $('stepInfo').textContent = `step ${st.idx + 1} / ${n}` + (r.truncated ? ` (first ${n} of ${r.stats.steps.toLocaleString()} shown)` : '') + (r.cached ? ' · saved result' : '');
    const b = $('banner');
    if (r.error) {
      b.className = 'banner bad';
      b.textContent = (r.error.limit ? '⏹ ' : '✖ ') + r.error.message + (st.idx === n - 1 ? '' : ' — jump to the last step to see where it stopped.');
    } else if (st.idx === n - 1) {
      if (r.truncated) { b.className = 'banner info'; b.innerHTML = `Animation covers the first ${n.toLocaleString()} steps. The full run took ${r.stats.steps.toLocaleString()} steps — counters below include all of them. Result: <code>${esc(fmt(r.result, true))}</code>`; }
      else if (st.run && st.run.entry === 'main' && typeof r.result === 'string') {
        const o = r.result.replace(/\s+$/, '');
        b.className = 'banner ok'; b.innerHTML = `✔ Program finished — it printed <code>${esc(o.length > 120 ? o.slice(0, 119) + '…' : o.replace(/\n/g, ' ⏎ ') || '(nothing)')}</code>` + expectedNote(r);
      }
      else { b.className = 'banner ok'; b.innerHTML = `✔ Returned <code>${esc(fmt(r.result, true))}</code>` + expectedNote(r); }
    } else b.className = 'banner hidden';
    if (st.idx === n - 1 && st.playing) stop();
  }

  function deser(v) {
    if (v === null || typeof v !== 'object') return v;
    switch (v.t) {
      case 'u': return undefined;
      case 'n': return v.v;
      case 'a': return v.v.map(deser);
      case 'o': return Object.fromEntries(v.v.map(([k, x]) => [k, deser(x)]));
      default: return null;
    }
  }
  function expectedNote(r) {
    const t = $('expected').value.trim();
    if (!t) return '';
    try {
      const got = deser(r.result);
      const flat = x => (typeof x === 'string' ? x : JSON.stringify(x)).replace(/[\[\]",]/g, ' ').trim().split(/\s+/).filter(Boolean).join(' ');
      let exp; try { exp = lit(t); } catch (e) { exp = t; }
      // same value, or the same tokens ("1 2 3" printed by a program vs [1,2,3] returned by a function)
      const ok = JSON.stringify(got) === JSON.stringify(exp) || flat(got) === flat(t);
      return ok ? ' <span class="pill run">matches expected ✓</span>' : ` <span class="pill bad">expected ${esc(JSON.stringify(exp))} ✗</span>`;
    } catch (e) { return ''; }
  }

  // ---------------- compare: both solutions, same input, one scrubber ----------------
  const normSteps = r => { let last = null; return r.steps.map(x => { if (x.vars) last = x.vars; else x.vars = last || {}; return x; }); };
  async function compare() {
    const btn = $('cmpBtn'), lang = st.lang;
    if (!allowRun() || !await ensureRunner()) return;
    if (!st.sols[1]) { showErr('Add a second solution first (the "+ Add solution to compare" tab), then press Compare again.'); return; }
    btn.disabled = true; stop();
    try {
      const runs = [];
      for (let i = 0; i < 2; i++) {
        const r = await execSolution(st.sols[i], lang, btn, st.sols[i].label);
        if (r.error) { showErr(r.error); return; }
        runs.push(r.run);
      }
      showErr(null);
      runs.forEach((r, i) => { st.runs[i] = r; r.steps = normSteps(r.result); r.lines = r.code.split('\n'); });
      st.run = runs[st.active];
      enterCompare(runs);
    } catch (e) { showErr(e.message); }
    finally { btn.disabled = false; btn.textContent = '⇄ Compare side by side'; }
  }
  $('cmpBtn').onclick = compare;

  function cmpSummary(runs) {
    const val = (r, k) => k === 'mem' ? r.result.stats.peakAux : r.result.stats[k];
    const rows = [['Steps executed', 'steps'], ['Loop iterations', 'iters'], ['Function calls', 'calls'], ['Extra memory (cells)', 'mem']].map(([label, k]) => {
      const a = val(runs[0], k), b = val(runs[1], k), mx = Math.max(a, b, 1);
      const ratio = a === b ? 'same' : (Math.max(a, b) / Math.max(1, Math.min(a, b))).toFixed(1) + '× ' + (a > b ? 'less in B' : 'less in A');
      const bar = (v, i) => `<div class="cb"><i style="width:${Math.max(2, v / mx * 100)}%;background:${COLORS[i]}"></i><span>${v.toLocaleString()}</span></div>`;
      return `<div class="cmp-row"><span class="cn">${label}</span>${bar(a, 0)}${bar(b, 1)}<span class="cr">${ratio}</span></div>`;
    }).join('');
    const same = JSON.stringify(deser(runs[0].result.result)) === JSON.stringify(deser(runs[1].result.result));
    const sa = runs[0].result.stats.steps, sb = runs[1].result.stats.steps;
    const faster = sa === sb ? 'Both did the same amount of work on this input.' : `${esc(sa > sb ? st.sols[1].label : st.sols[0].label)} needed ${(Math.max(sa, sb) / Math.max(1, Math.min(sa, sb))).toFixed(1)}× fewer steps on this input.`;
    return `<div class="cmp-sum"><div class="cmp-title"><b>Same input, two solutions</b>
      <label class="inl">Line up by <select id="cmpSync"><option value="step">step number (see who finishes first)</option><option value="prog">progress (same % through each run)</option></select></label>
      <button id="cmpBack">← Back to editing</button></div>
      <div class="cmp-key"><span><i style="background:${COLORS[0]}"></i>${esc(st.sols[0].label)}</span><span><i style="background:${COLORS[1]}"></i>${esc(st.sols[1].label)}</span></div>
      ${rows}
      <div class="cmp-verdict ${same ? 'ok' : 'bad'}">${same ? '✔ Both returned the same output.' : '✖ The outputs differ (fine if several answers are valid, otherwise one solution is wrong).'} ${faster}</div></div>`;
  }
  function enterCompare(runs) {
    view('stage');
    if (window.DSACoach) window.DSACoach.hide();
    const root = $('cmp');
    root.innerHTML = cmpSummary(runs) + '<div class="cmp-grid">' + runs.map((r, i) => `<div class="cmp-col" style="--a:${COLORS[i]}">
      <div class="cmp-h"><i style="background:${COLORS[i]}"></i><b>${esc(st.sols[i].label)}</b><span class="cmp-n"></span></div>
      <div class="codeview cmp-code"></div><div class="explain"></div>
      <div class="box"><div class="box-h">Variables</div><div class="vars"></div></div><div class="collections"></div>
      <div class="box"><div class="box-h">Call stack</div><div class="stack"></div></div></div>`).join('') + '</div>';
    const cols = [...root.querySelectorAll('.cmp-col')].map((el, i) => {
      const viz = DSAViz.create({ collections: el.querySelector('.collections'), scalars: el.querySelector('.vars'), stack: el.querySelector('.stack'), explain: el.querySelector('.explain') });
      const cv = el.querySelector('.cmp-code'); buildCodeView(runs[i], cv);
      return { el, viz, cv, n: el.querySelector('.cmp-n') };
    });
    const M = Math.max(...runs.map(r => r.steps.length), 1);
    st.cmp = { runs, cols, M, sync: 'step' };
    st.steps = new Array(M).fill(0);                      // playback / scrubber only need the length
    document.body.classList.add('comparing');
    $('placeholder').classList.add('hidden'); $('viz').classList.add('hidden'); root.classList.remove('hidden');
    st.mode = 'view'; $('logs').classList.add('hidden');
    $('scrub').max = M - 1;
    $('cmpBack').onclick = () => { leaveView(true); loadEditor(); };
    $('cmpSync').onchange = e => { st.cmp.sync = e.target.value; renderCmp(); };
    go(0);
  }
  function renderCmp() {
    const c = st.cmp, t = st.idx;
    c.cols.forEach((col, i) => {
      const run = c.runs[i], n = run.steps.length;
      if (!n) { col.n.textContent = run.result.error ? 'error' : 'no steps'; col.el.querySelector('.explain').textContent = run.result.error ? run.result.error.message : ''; return; }
      const k = c.sync === 'prog' ? Math.round(t / Math.max(1, c.M - 1) * (n - 1)) : Math.min(t, n - 1);
      col.viz.render(run.steps[k], k > 0 ? run.steps[k - 1] : null, { meta: run.meta, lines: run.lines, index: k, total: n });
      setActiveLine(run.steps[k].line, col.cv);
      col.n.textContent = `step ${k + 1} / ${n}` + (k === n - 1 ? ' · finished ✓' : '');
      col.el.classList.toggle('done', k === n - 1);
    });
    $('scrub').value = t;
    $('stepInfo').textContent = `step ${t + 1} / ${c.M}`;
    $('banner').className = 'banner hidden';
    if (t === c.M - 1 && st.playing) stop();
  }

  // steps per second for each notch of the slider: finer at the slow end, where you read along
  const SPEEDS = [.2, .25, .33, .5, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 22, 30];
  const speed = () => SPEEDS[+$('speed').value] || 2;
  $('speed').addEventListener('input', () => {
    const v = speed();
    $('speedText').textContent = v < 1 ? `1 step / ${Math.round(1 / v)} s` : `${v} step${v === 1 ? '' : 's'}/s`;
    if (st.playing) { stop(); play(); }                    // do not sit out the old, longer wait
  });
  function play() {
    if (!st.steps.length) return;
    if (st.idx >= st.steps.length - 1) go(0);
    st.playing = true; $('bPlay').textContent = '⏸';
    const tick = () => {
      if (!st.playing) return;
      if (st.idx >= st.steps.length - 1) { stop(); return; }
      go(st.idx + 1);
      if (window.DSAReplay && window.DSAReplay.isBreak(st.steps[st.idx])) { stop(); return; }
      st.timer = setTimeout(tick, 1000 / speed());
    };
    st.timer = setTimeout(tick, 1000 / speed());
  }
  function stop() { st.playing = false; clearTimeout(st.timer); $('bPlay').textContent = '▶'; }
  $('bPlay').onclick = () => st.playing ? stop() : play();
  $('bNext').onclick = () => { stop(); go(st.idx + 1); };
  $('bPrev').onclick = () => { stop(); go(st.idx - 1); };
  $('bFirst').onclick = () => { stop(); go(0); };
  $('bLast').onclick = () => { stop(); go(st.steps.length - 1); };
  $('scrub').oninput = e => { stop(); go(+e.target.value); };
  document.addEventListener('keydown', e => {
    if (st.mode !== 'view' || /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement.tagName)) return;
    if (e.key === ' ') { e.preventDefault(); $('bPlay').click(); }
    else if (e.key === 'ArrowRight') { stop(); go(st.idx + 1); }
    else if (e.key === 'ArrowLeft') { stop(); go(st.idx - 1); }
    else if (e.key === 'Home') { stop(); go(0); }
    else if (e.key === 'End') { stop(); go(st.steps.length - 1); }
  });

  // ---------------- stats ----------------
  function renderStats(run) {
    const s = run.result.stats, r = run.result;
    const num = v => Number(v).toLocaleString();
    const ms = r.rawMs != null ? (r.rawMs < 0.001 ? '<0.001' : r.rawMs < 0.01 ? '<0.01' : r.rawMs.toFixed(r.rawMs < 1 ? 3 : 2)) + ' ms' : '—';
    const cards = [
      ['Steps executed', num(s.steps), 'statements run — the main operation count'],
      ['Loop iterations', num(s.iters), 'times a loop body started'],
      ['Function calls', num(s.calls), s.calls ? `deepest recursion: ${s.maxDepth}` : 'no calls'],
      ['Extra memory (est.)', `${num(s.peakAux)} cells`, `≈ ${num(s.peakAux * 8)} bytes beyond the input`],
      ['Real run time', ms, 'plain compiled/uninstrumented code, averaged']
    ];
    $('stats').innerHTML = cards.map(c => `<div class="stat"><div class="sv">${c[1]}</div><div class="sl">${c[0]}</div><div class="sh">${c[2]}</div></div>`).join('') +
      (st.probe[st.active] ? '' : '<div class="stat tip"><div class="sl">Want Big-O?</div><div class="sh">Press <b>⚡ Measure growth</b> below — it runs this solution on bigger and bigger inputs.</div></div>');
  }
  function renderLogs(r) {
    const l = $('logs');
    if (r.logs && r.logs.length) { l.classList.remove('hidden'); l.innerHTML = '<b>program output</b>' + r.logs.map(x => `<div>${esc(x)}</div>`).join(''); }
    else l.classList.add('hidden');
  }

  // ---------------- probe / compare ----------------
  async function measure() {
    const btn = $('probeBtn');
    const lang = st.lang;
    const sizes = $('sizes').value.split(/[,\s]+/).map(Number).filter(n => n > 0 && isFinite(n));
    const gen = $('gen').value.trim();
    if (!gen || !sizes.length) { showErr('Give an input generator and at least one size.'); return; }
    if (!allowRun() || !await ensureRunner()) return;
    let runs;
    try { runs = await DSAGenerator.runs(gen, sizes); } catch (e) { showErr('Input generator error: ' + e.message); return; }
    st.probe = [null, null];
    $('probeOut').classList.remove('hidden');
    btn.disabled = true;
    try {
      for (let i = 0; i < 2; i++) {
        const sol = st.sols[i];
        if (!sol) continue;
        btn.textContent = `Measuring ${sol.label}…`;
        await analyze(sol, lang);
        if (!sol.fns[lang].includes(sol.entry[lang])) sol.entry[lang] = (st.exampleEntry && sol.fns[lang].includes(st.exampleEntry)) ? st.exampleEntry : pickEntry(sol.fns[lang], code(sol));
        if (!sol.entry[lang]) { st.probe[i] = { points: [], stopped: `${sol.label}: no function found` }; drawProbe(); continue; }
        const src = code(sol);
        try {
          const res = await DSAHelper.probe({ lang, code: src, entry: sol.entry[lang], runs });
          st.probe[i] = res.compileError ? { points: [], stopped: `${sol.label}: ${res.compileError.message}` } : res;
        } catch (e) { st.probe[i] = { points: (st.probe[i] && st.probe[i].points) || [], stopped: `${sol.label}: ${e.message}` }; }
        drawProbe();
      }
    } finally { btn.disabled = false; btn.textContent = '⚡ Measure growth'; }
    if (st.runs[st.active]) renderStats(st.runs[st.active]);
  }
  $('probeBtn').onclick = measure;
  $('metricSeg').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    st.metric = b.dataset.m;
    [...$('metricSeg').querySelectorAll('button')].forEach(x => x.classList.toggle('on', x === b));
    drawProbe();
  });
  $('logY').onchange = drawProbe;

  function drawProbe() {
    const m = st.metric;
    const label = { ops: 'operations (steps)', ms: 'time (ms)', mem: 'extra memory (cells)' }[m];
    const sols = st.sols.map((s, i) => s && st.probe[i] ? { s, i, p: st.probe[i] } : null).filter(Boolean);
    const series = sols.map(({ s, i, p }) => ({ name: s.label, color: COLORS[i], points: p.points.map(q => ({ x: q.n, y: q[m] })) }));
    DSAComplexity.chart($('chart'), series, { yLabel: label, logY: $('logY').checked });
    $('legend').innerHTML = sols.map(({ s, i }) => `<span><i style="background:${COLORS[i]}"></i>${esc(s.label)}</span>`).join('');

    const fitBox = [];
    sols.forEach(({ s, i, p }) => {
      const t = DSAComplexity.fit(p.points.map(q => ({ n: q.n, y: q.ops })));
      const sp = DSAComplexity.fit(p.points.map(q => ({ n: q.n, y: q.mem })), { exp: false, nlogn: false });
      const warn = p.stopped ? `<div class="warn">${esc(p.stopped)}</div>` : '';
      fitBox.push(`<div class="verdict" style="border-color:${COLORS[i]}"><div class="vt">${esc(s.label)}</div>` +
        `<div class="vrow"><span>Time</span><b>${t ? t.label : '—'}</b></div>` +
        `<div class="vrow"><span>Space</span><b>${sp ? sp.label : '—'}</b></div>${warn}</div>`);
    });
    $('verdicts').innerHTML = fitBox.join('');

    const ns = [...new Set(sols.flatMap(({ p }) => p.points.map(q => q.n)))].sort((a, b) => a - b);
    const cell = (p, n, k) => { const q = p.points.find(x => x.n === n); if (!q) return '<td class="na">—</td>'; const v = q[k]; return `<td>${v == null ? '—' : k === 'ms' ? (v < 0.001 ? '<0.001' : v < 0.01 ? '<0.01' : v.toFixed(v < 1 ? 3 : 2)) : Number(v).toLocaleString()}</td>`; };
    let html = '<tr><th>n</th>' + sols.map(({ s, i }) => `<th colspan="3" style="color:${COLORS[i]}">${esc(s.label)}</th>`).join('') + '</tr>';
    html += '<tr class="sub"><th></th>' + sols.map(() => '<th>steps</th><th>ms</th><th>memory</th>').join('') + '</tr>';
    ns.forEach(n => { html += `<tr><td>${n}</td>` + sols.map(({ p }) => cell(p, n, 'ops') + cell(p, n, 'ms') + cell(p, n, 'mem')).join('') + '</tr>'; });
    $('probeTable').innerHTML = html;

    if (sols.length === 2) {
      const [a, b] = sols;
      const bad = a.p.points.find(q => { const o = b.p.points.find(x => x.n === q.n); return o && q.out != null && o.out != null && q.out !== o.out; });
      const note = bad ? `<div class="warn">Outputs differ at n=${bad.n}. Fine if several answers are valid, otherwise one solution is wrong.</div>` : (a.p.points.length && b.p.points.length ? '<div class="okline">Both solutions returned identical output on every size ✓</div>' : '');
      $('verdicts').insertAdjacentHTML('beforeend', note);
    }
  }

  // Code that arrived in a share link runs natively on this machine in "My PC" mode, so ask first.
  function allowRun() {
    if (!st.fromLink || DSAHelper.mode !== 'local') return true;
    if (!window.confirm('This code came from a share link. "My PC" runs it directly on your computer, with access to your files.\n\nRead the code first. Run it?')) return false;
    st.fromLink = false; return true;
  }
  async function ensureRunner() {
    if (!st.helperOk) { await checkHelper(); if (st.helperOk) await refreshEntry(); }
    if (!st.helperOk) showErr(helperMsg());
    return st.helperOk;
  }

  // ---------------- runner status ----------------
  let checkSeq = 0;
  async function checkHelper() {
    const chip = $('helperChip'), mine = ++checkSeq, mode = DSAHelper.mode;
    st.helperOk = false; st.helperInfo = null;
    chip.textContent = mode === 'online' ? 'server: waking up…' : mode === 'browser' ? 'loading Python…' : 'computer: connecting…'; chip.className = 'chip'; chip.title = '';
    try {
      const h = await DSAHelper.health();
      if (mine !== checkSeq) return;                  // the user switched runners meanwhile
      st.helperOk = true; st.helperInfo = h;
      const ok = [h.cpp ? 'C++' : null, h.java ? 'Java' : null, h.py ? 'Python' : null].filter(Boolean).join(' + ');
      chip.textContent = ok || 'no compilers found'; chip.className = 'chip ' + (ok ? 'ok' : 'bad');
      chip.title = [h.cpp, h.java, h.py].filter(Boolean).join('\n');
    } catch (e) {
      if (mine !== checkSeq) return;
      chip.textContent = e.auth ? 'token needed' : mode === 'online' ? 'server unreachable' : mode === 'browser' ? 'Python not loaded' : 'helper not running';
      chip.className = 'chip bad'; chip.title = e.message;
    }
    renderLangs();
    renderHelperInfo();
  }
  function renderHelperInfo() {
    const h = st.helperInfo, mode = DSAHelper.mode;
    const about = {
      online: 'Code is sent to the online server, so there is nothing to install. It has little CPU and sleeps when idle.',
      local: 'Code runs on your computer: fastest, private, works offline. Start <code>node helper/server.js</code> and open the link it prints.',
      browser: 'Python runs inside this tab: nothing to install and your code is not sent anywhere. The first load downloads a few MB. C++ and Java are not available here.'
    }[mode];
    $('helperInfo').innerHTML = about + (h ? `<br>${mode === 'browser' ? esc(h.py) : `C++: ${esc(h.cpp || 'not found')}<br>Java: ${esc(h.java || 'not found')}<br>Python: ${esc(h.py || 'not found')}`}` : '<br>Not connected.');
    $('tokenRow').classList.toggle('hidden', mode !== 'local' || DSAHelper.served);
  }
  // the My PC / Server switch. "Browser" joins it only for Python, the one language it can run.
  function renderRunSw() {
    const box = $('runSw'), can = DSAHelper.modes();
    box.innerHTML = '';
    Object.keys(RUNNER_NAME).filter(m => can.includes(m) && (m !== 'browser' || st.lang === 'py' || DSAHelper.mode === 'browser')).forEach(m => {
      const b = document.createElement('button'), on = DSAHelper.mode === m;
      b.type = 'button'; b.textContent = RUNNER_NAME[m]; b.title = RUNNER_TIP[m]; b.className = on ? 'on' : '';
      b.setAttribute('aria-pressed', on);
      b.onclick = () => { if (DSAHelper.mode !== m) useRunner(m); };
      box.append(b);
    });
  }
  async function useRunner(mode) {
    DSAHelper.setMode(mode);
    await DSAStore.setSettings({ runner: DSAHelper.mode });
    renderRunSw();
    leaveView(true); st.probe = [null, null]; $('probeOut').classList.add('hidden'); showErr(null);
    if (DSAHelper.mode === 'browser' && st.lang !== 'py') await setLang('py');
    renderLangs();
    await checkHelper(); await refreshEntry();
  }
  $('tokenSave').onclick = async () => {
    const cfg = { token: $('tokenIn').value.trim(), url: $('urlIn').value.trim().replace(/\/$/, '') };
    DSAHelper.configure(cfg);
    await DSAStore.setSettings({ helper: cfg });
    await checkHelper(); await refreshEntry();
  };
  // "#connect=PORT.TOKEN" is the link the helper prints. Only this computer can be named, and it is saved only if it answers.
  async function connectFromHash() {
    const m = location.hash.match(/^#connect=(\d{2,5})\.([a-f0-9]{48})$/);
    if (!m) return false;
    history.replaceState(null, '', location.pathname + location.search);       // keep the token out of the address bar
    const before = { mode: DSAHelper.mode, url: DSAHelper.local.url, token: DSAHelper.local.token };
    const cfg = { url: 'http://127.0.0.1:' + m[1], token: m[2] };
    DSAHelper.configure(cfg); DSAHelper.setMode('local');
    await checkHelper();
    if (st.helperOk) {
      await DSAStore.setSettings({ helper: cfg, runner: 'local' });
      $('tokenIn').value = cfg.token; $('urlIn').value = cfg.url;
      toast('Connected to your computer. Code now runs on it.');
    } else {
      DSAHelper.configure(before); DSAHelper.setMode(before.mode);
      toast('Could not reach the helper. Keep it running, allow "local network" access if the browser asks, then open the link again.');
      await checkHelper();
    }
    renderRunSw();
    return true;
  }

  // ---------------- drawer: saved workspaces + storage ----------------
  const drawer = $('drawer');
  $('settingsBtn').onclick = async () => { drawer.classList.toggle('hidden'); if (!drawer.classList.contains('hidden')) { renderHelperInfo(); await renderSaved(); await renderLibrary(); } };
  $('drawerClose').onclick = () => drawer.classList.add('hidden');
  const backdrop = $('backdrop');
  new MutationObserver(() => backdrop.classList.toggle('hidden', drawer.classList.contains('hidden'))).observe(drawer, { attributes: true, attributeFilter: ['class'] });
  backdrop.onclick = () => drawer.classList.add('hidden');
  document.addEventListener('keydown', e => { if (e.key === 'Escape') drawer.classList.add('hidden'); });
  document.addEventListener('click', e => { if (e.target.closest('[data-open=settings]')) $('settingsBtn').click(); });
  $('themeBtn').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; try { localStorage.setItem('dsa.theme', t); } catch (e) { /* private mode */ } };
  async function renderSaved() {
    const list = await DSAStore.list();
    $('savedList').innerHTML = list.length ? '' : '<div class="empty">Nothing saved yet.</div>';
    list.forEach(e => {
      const row = document.createElement('div'); row.className = 'saved';
      row.innerHTML = `<div class="nm">${esc(e.name)}<div class="meta">${esc(e.sols.map(s => s.label).join(' vs '))} · ${new Date(e.ts).toLocaleDateString()}</div></div><button data-a="load">Load</button><button data-a="del">✕</button>`;
      row.querySelector('[data-a=load]').onclick = () => loadSaved(e);
      row.querySelector('[data-a=del]').onclick = async () => { await DSAStore.remove(e.id); renderSaved(); if (window.DSASync) window.DSASync.soon(); };
      $('savedList').append(row);
    });
    const u = await DSAStore.usage();
    $('usageBar').style.width = Math.max(1, Math.min(100, u.bytes / u.quota * 100)) + '%';
    $('usageText').textContent = `${DSAStore.backend}: ${(u.bytes / 1024).toFixed(1)} KB used of ${(u.quota / 1048576).toFixed(0)} MB · ${list.length} saved`;
  }
  $('saveBtn').onclick = async () => {
    try {
    const name = $('saveName').value.trim() || cur().label + ' ' + new Date().toLocaleTimeString();
    await DSAStore.save({ name, lang: st.lang, entry: st.exampleEntry, args: $('args').value, expected: $('expected').value, gen: $('gen').value, sizes: $('sizes').value,
      sols: st.sols.filter(Boolean).map(s => ({ label: s.label, codes: s.codes, entry: s.entry })) });
    $('saveName').value = ''; renderSaved(); if (window.DSASync) window.DSASync.soon();
    } catch (e) { toast('Could not save: this browser\'s storage may be full. Download a backup below, then delete old saved items.'); }
  };

  // ---------------- drawer: solved questions + backup ----------------
  async function renderLibrary() {
    const all = await DSALibrary.list(), box = $('solvedList');
    box.innerHTML = all.length ? '' : '<div class="empty">Press Run tests or Submit: every solution you try is kept here.</div>';
    const q = $('solvedFind').value.trim().toLowerCase();
    all.filter(e => e.q.title.toLowerCase().includes(q)).slice(0, 100).forEach(({ q, sols }) => {
      const row = document.createElement('details'); row.className = 'solved-q';
      row.innerHTML = `<summary><b>${sols.some(s => s.accepted) ? '✓' : '·'}</b> ${esc(q.title)} <span class="meta">${sols.length}</span></summary>`;
      sols.forEach(s => {
        const line = document.createElement('div'); line.className = 'saved';
        line.innerHTML = `<div class="nm">${esc(LANG_NAME[s.lang])} · ${s.accepted ? 'Accepted' : s.total ? `${s.passed}/${s.total} passed` : 'draft'}<div class="meta">${new Date(s.updatedAt).toLocaleString()}</div></div><button>Open</button>`;
        line.querySelector('button').onclick = () => loadSaved({ question: q, lang: s.lang, entry: null, args: s.input, expected: s.expected, gen: '', sizes: '',
          sols: [{ label: q.title, codes: { cpp: '', java: '', py: '', [s.lang]: s.code }, entry: {} }] });
        row.append(line);
      });
      box.append(row);
    });
    let est = null, kept = false;
    try { est = await navigator.storage.estimate(); kept = await navigator.storage.persisted(); } catch (e) { /* not offered here (extension sandbox) */ }
    const mb = v => (v / 1048576).toFixed(v < 10485760 ? 2 : 0) + ' MB';
    $('dbText').textContent = `${await DSADB.backend()}: ${all.length} question${all.length === 1 ? '' : 's'}` +
      (est ? ` · this site uses ${mb(est.usage)} of ${mb(est.quota)}` : '') + (kept ? ' · protected from auto-delete' : ' · the browser may delete it if the disk fills up, so keep a backup');
  }
  $('solvedFind').oninput = renderLibrary;
  $('backupBtn').onclick = async () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([await DSALibrary.export()], { type: 'application/json' }));
    a.download = `dsa-quest-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  $('restoreBtn').onclick = () => $('restoreFile').click();
  $('restoreFile').onchange = async () => {
    const file = $('restoreFile').files[0]; $('restoreFile').value = '';
    if (!file || !window.confirm('Restore only a backup you made yourself: code inside it can later run on your computer in "My PC" mode.\n\nRestoring adds to what is here and deletes nothing. Continue?')) return;
    try {
      if (file.size > 50e6) throw new Error('The file is too large.');
      const n = await DSALibrary.import(await file.text());
      toast(`Restored ${n.solutions} new solution(s) and ${n.saved} saved workspace(s).`);
      setTimeout(() => location.reload(), 1200);        // the game state is read at start-up
    } catch (e) { toast('Could not restore: ' + e.message); }
  };
  $('clearCacheBtn').onclick = async () => { await DSADB.cacheClear(); toast('Run cache cleared. Your solutions are untouched.'); };
  async function loadSaved(e) {
    probEx = []; if (window.DSAQuest) window.DSAQuest.leaveLevel();
    st.question = e.question || (e.name ? { id: 'saved:' + e.id, title: e.name } : null);
    stop(); st.runs = [null, null]; st.probe = [null, null]; st.run = null; st.exampleEntry = e.entry || null;
    st.sols = [blankSol(e.sols[0].label, e.sols[0].codes), e.sols[1] ? blankSol(e.sols[1].label, e.sols[1].codes) : null];
    st.sols.forEach((s, i) => { if (s) s.entry = e.sols[i].entry || {}; });
    st.lang = LANG_NAME[e.lang] ? e.lang : 'cpp'; st.active = 0;
    $('args').value = e.args; $('expected').value = e.expected; $('gen').value = e.gen; $('sizes').value = e.sizes;
    $('probeOut').classList.add('hidden');
    leaveView(true); renderLangs(); loadEditor(); renderTabs(); drawer.classList.add('hidden'); view('code');
    await refreshEntry();
  }

  // ---------------- share link: the whole workspace in the URL hash (no server) ----------------
  const bytesToB64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const b64uToBytes = t => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  async function pipeBytes(bytes, stream) { const r = new Response(new Blob([bytes]).stream().pipeThrough(stream)); return new Uint8Array(await r.arrayBuffer()); }
  function workspace() {
    return { v: 1, lang: st.lang, entry: st.exampleEntry, args: $('args').value, expected: $('expected').value, gen: $('gen').value, sizes: $('sizes').value,
      sols: st.sols.filter(Boolean).map(s => ({ label: s.label, codes: s.codes, entry: s.entry })) };
  }
  async function packWorkspace() {
    const raw = new TextEncoder().encode(JSON.stringify(workspace()));
    if (typeof CompressionStream === 'function') return 's' + bytesToB64u(await pipeBytes(raw, new CompressionStream('deflate-raw')));
    return 'p' + bytesToB64u(raw);
  }
  async function unpackWorkspace(tag) {
    const kind = tag[0], bytes = b64uToBytes(tag.slice(1));
    const raw = kind === 's' ? await pipeBytes(bytes, new DecompressionStream('deflate-raw')) : bytes;
    if (raw.length > 2e6) throw new Error('too large');
    const w = JSON.parse(new TextDecoder().decode(raw));
    // only plain strings are accepted: nothing from a link is ever executed or inserted as HTML
    const str = (x, d = '') => (typeof x === 'string' ? x.slice(0, 200000) : d);
    if (!w || !Array.isArray(w.sols) || !w.sols.length || w.sols.length > 2) throw new Error('not a share link');
    const sols = w.sols.map(s => ({ label: str(s && s.label, 'Solution').slice(0, 60), codes: { cpp: str(s.codes && s.codes.cpp), java: str(s.codes && s.codes.java), py: str(s.codes && s.codes.py) },
      entry: Object.fromEntries(['cpp', 'java', 'py'].map(l => [l, str(s.entry && s.entry[l])]).filter(([, v]) => v)) }));
    const url = /^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/$/.test(w.url) ? w.url : '';
    return { url, lang: LANG_NAME[w.lang] ? w.lang : 'cpp', entry: str(w.entry) || null, args: str(w.args), expected: str(w.expected), gen: str(w.gen), sizes: str(w.sizes), sols };
  }
  let toastTimer;
  function toast(msg, linkToCopy) {
    const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toastTimer);
    if (linkToCopy) {                                    // no clipboard access: offer the link in a box, already selected
      const i = document.createElement('input'); i.readOnly = true; i.value = linkToCopy; i.className = 'toast-link'; t.append(i); i.focus(); i.select();
    }
    toastTimer = setTimeout(() => t.classList.add('hidden'), linkToCopy ? 20000 : 4200);
  }
  async function share() {
    try {
      const tag = await packWorkspace();
      const base = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && window.DSA_SHARE_BASE ? window.DSA_SHARE_BASE : location.origin + location.pathname;
      const url = base + '#' + tag;
      window.__lastShare = url;
      let copied = false;
      try { await Promise.race([navigator.clipboard.writeText(url), new Promise((_, no) => setTimeout(() => no(new Error('clipboard timeout')), 1500))]); copied = true; } catch (e) { /* no clipboard permission */ }
      toast((copied ? 'Link copied' : 'Copy this link') + ' — it holds your code and input (' + url.length.toLocaleString() + ' characters)' + (url.length > 8000 ? '. It is long: some apps may cut it off.' : '.'), copied ? null : url);
    } catch (e) { toast('Could not make a link: ' + e.message); }
  }
  $('shareBtn').onclick = share;
  if (window.DSA_BRIDGE) $('shareBtn').classList.add('hidden');       // a link to an extension page would open nowhere

  async function loadFromHash() {
    const m = location.hash.match(/^#([sp][A-Za-z0-9_-]+)$/);
    if (!m) return false;
    try {
      const w = await unpackWorkspace(m[1]);
      await loadSaved(w);
      st.fromLink = true;
      if (w.url) { $('probUrl').value = w.url; await fetchProblem(null, true); }
      history.replaceState(null, '', location.pathname + location.search);        // edits after this point are yours, not the link's
      toast('Loaded the solution from a share link. Press Visualize to run it.');
      return true;
    } catch (e) { toast('That share link could not be read.'); return false; }
  }

  // ---------------- what the game and replay modules use ----------------
  // the arguments for one typed test, ready to send to a runner
  function argsFor(text, entry, lang) {
    const fn = ((cur().meta[lang] || {}).functions || []).find(f => f.name === entry);
    if (fn && fn.program) return [text.replace(/\r/g, '')];
    const pa = parseArgs(text);
    return (pa.stdin ? orderByParams(pa.lits, fn) : pa.lits).map(lit);
  }
  function matches(result, want) {
    const flat = x => (typeof x === 'string' ? x : JSON.stringify(x) || '').replace(/[\[\]",]/g, ' ').trim().split(/\s+/).filter(Boolean).join(' ');
    let exp; try { exp = lit(want); } catch (e) { exp = want; }
    const got = deser(result);
    return JSON.stringify(got) === JSON.stringify(exp) || flat(got) === flat(want);
  }
  const setCode = (lang, text) => { cur().codes[lang] = text; updateGutter(); };
  // put another approach in the second tab and run both side by side (from the race screen)
  async function against(label, py, args) {
    const other = st.sols[1];
    if (other && other.label.indexOf('vs ') !== 0 && (other.codes.py || '').trim() && !window.confirm(`Replace "${other.label}" with this approach?`)) return;
    st.sols[1] = blankSol('vs ' + label, { cpp: '', java: '', py });
    st.active = 0; leaveView(true); loadEditor(); renderTabs();
    $('args').value = args; $('expected').value = '';
    await compare();
  }
  window.DSAApp = { against, setCode, st, go, stop, toast, allowRun, ensureRunner, refreshEntry, deser, argsFor, matches, loadWorkspace: loadSaved, examples: () => probEx, loadSolved };

  // ---------------- boot ----------------
  (async function boot() {
    DSAViz.init({ collections: $('collections'), scalars: $('scalars'), stack: $('stack'), explain: $('explain') });
    try {
      const s = await DSAStore.settings();
      if (s.helper) DSAHelper.configure(s.helper);
      // before "Run on" existed, a saved token meant "use my computer"
      DSAHelper.setMode(s.runner || (s.helper && s.helper.token ? 'local' : DSAHelper.mode));
    } catch (e) { /* no saved settings */ }
    $('tokenIn').value = DSAHelper.local.token; $('urlIn').value = DSAHelper.local.url;
    if (DSAHelper.mode === 'browser') st.lang = 'py';
    renderLangs();
    if (!await connectFromHash()) await checkHelper();
    await loadExample(0);
    await loadFromHash();
    window.DSACatalog.fromHash();
    window.addEventListener('hashchange', async () => { if (!await connectFromHash()) await loadFromHash(); else await refreshEntry(); });        // pasting another share link into this tab
    window.__dsa = st;      // handy for debugging in the console
  })();
})();
