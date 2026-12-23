#!/usr/bin/env node
// Striver-sheet differential test.
//   node tests/sheet/run.js [filter] [--lang=js,cpp,java] [--trace-check] [--part=1/4]
// For every problem: brute + optimal, in JS / C++ / Java, on every test input.
//   - no error, result equals the hand-checked expected value (when given)
//   - all six implementations agree with each other
//   - the trace is well-formed (lines inside the source, balanced calls/returns)
//   - (problems with a generator) the probe classifies brute / optimal complexity as declared
const fs = require('fs');
const path = require('path');
const { runLang, lit, same, exec } = require('../harness.js');
const { instrument } = require('../ref-js/instrument.js');
const rt = require('../ref-js/runtime.js')();
const Complexity = require('../../js/complexity.js');

const args = process.argv.slice(2);
const filter = args.find(a => !a.startsWith('--'));
const langs = ((args.find(a => a.startsWith('--lang=')) || '--lang=js,cpp,java').split('=')[1]).split(',');
const withProbe = !args.includes('--no-probe');

// the same spread-out code that the app shows (tools/build-solved.js), so what you read there is what passed here
const { cpp: wrapCpp, java: wrapJava } = require('../../../tools/build-solved.js');
const srcFor = (s, lang) => lang === 'js' ? s.js : lang === 'cpp' ? wrapCpp(s.cpp) : wrapJava(s.java);

function checkTrace(r, src, entry) {
  const lines = src.split('\n').length, problems = [];
  const steps = r.steps || [];
  if (!steps.length) return ['no trace steps'];
  let depthCalls = 0;
  for (const s of steps) {
    if (!['l', 'c', 'r'].includes(s.k)) problems.push('bad step kind ' + s.k);
    if (!(s.line >= 1 && s.line <= lines)) problems.push(`line ${s.line} outside 1..${lines}`);
    if (!s.stack) problems.push('step without stack');
    if (s.k === 'c') depthCalls++; if (s.k === 'r') depthCalls--;
    if (depthCalls < 0) problems.push('return without call');
    try { JSON.stringify(s.vars); } catch (e) { problems.push('vars not serializable'); }
    if (problems.length > 3) break;
  }
  if (!r.truncated && depthCalls !== 0) problems.push('unbalanced calls/returns: ' + depthCalls);
  const last = steps[steps.length - 1];
  if (!r.truncated && last.k !== 'r') problems.push('last step is not a return');
  return problems;
}

async function testProblem(p) {
  const fails = [];
  const results = {};                    // [kind][lang] -> values per test
  const jobs = [];
  for (const kind of ['brute', 'optimal']) {
    const sol = p[kind]; if (!sol) continue;
    for (const lang of langs) {
      jobs.push((async () => {
        const src = srcFor(sol, lang);
        results[kind + '/' + lang] = [];
        for (let t = 0; t < p.tests.length; t++) {
          let r = await runLang(lang, src, p.entry, p.tests[t]);
          if (r.error && r.error.compile) { fails.push(`${kind}/${lang}: COMPILE ${r.error.message}`); break; }
          if (r.error) { fails.push(`${kind}/${lang} test#${t}: ERROR ${r.error.message}`); results[kind + '/' + lang].push(undefined); continue; }
          let v = r.value;
          if (v === undefined && r.after) v = r.after[0];
          results[kind + '/' + lang].push(v);
          if (t === 0) { const tp = checkTrace(r.raw, src, p.entry); if (tp.length) fails.push(`${kind}/${lang}: TRACE ${tp.join('; ')}`); }
        }
      })());
    }
  }
  await Promise.all(jobs);
  const keys = Object.keys(results);
  for (let t = 0; t < p.tests.length; t++) {
    const exp = p.expected && p.expected[t] !== undefined ? lit(p.expected[t]) : undefined;
    const ref = results[keys[0]] ? results[keys[0]][t] : undefined;
    for (const k of keys) {
      const v = results[k][t];
      if (v === undefined && fails.some(f => f.startsWith(k))) continue;
      if (exp !== undefined && !same(v, exp, p.cmp)) fails.push(`${k} test#${t}: got ${JSON.stringify(v)} expected ${JSON.stringify(exp)}`);
      else if (exp === undefined && !same(v, ref, p.cmp)) fails.push(`${k} test#${t}: got ${JSON.stringify(v)} but ${keys[0]} gave ${JSON.stringify(ref)}`);
    }
  }
  // complexity probe (declared per problem)
  if (withProbe && p.complexity && p.gen) {
    for (const kind of ['brute', 'optimal']) {
      if (!p.complexity[kind] || !p[kind]) continue;
      for (const lang of langs) {
        try {
          const src = srcFor(p[kind], lang), genFn = lit(p.gen);
          let points, stopped;
          if (lang === 'js') {
            const ins = instrument(src);
            ({ points, stopped } = rt.probe({ code: ins.code, raw: src, entry: p.entry, gen: p.gen, sizes: p.sizes }, null));
          } else ({ points, stopped } = await exec.probe({ lang, code: src, entry: p.entry, runs: p.sizes.map(n => ({ n, args: genFn(n) })) }));
          const fit = Complexity.fit(points.map(q => ({ n: q.n, y: q.ops })));
          const want = (lang === 'js' && p.complexityJs && p.complexityJs[kind]) || p.complexity[kind];     // the JS reference engine counts a sort as one step
          if (!fit || fit.label !== want) fails.push(`${kind}/${lang}: complexity ${fit ? fit.label : 'n/a'} expected ${want}${stopped ? ' (' + stopped + ')' : ''}`);
        } catch (e) { fails.push(`${kind}/${lang}: probe failed: ${e.message}`); }
      }
    }
  }
  return fails;
}

(async () => {
  const dir = __dirname;
  const files = fs.readdirSync(dir).filter(f => /^batch.*\.js$/.test(f)).sort();
  let problems = [];
  for (const f of files) for (const p of require(path.join(dir, f))) { p.file = f; problems.push(p); }
  const part = (args.find(a => a.startsWith('--part=')) || '').match(/(\d+)\/(\d+)/);
  if (part) problems = problems.filter((_, i) => i % +part[2] === +part[1] - 1);
  if (filter) problems = problems.filter(p => p.id.includes(filter) || p.file.includes(filter));
  console.log(`Testing ${problems.length} problems x brute/optimal x [${langs.join(', ')}]${withProbe ? ' + complexity probes' : ''}\n`);
  const t0 = Date.now();
  let ok = 0, bad = 0, sols = 0; const failed = [];
  const queue = problems.slice(); const CONC = 5;
  await Promise.all(Array.from({ length: CONC }, async () => {
    while (queue.length) {
      const p = queue.shift();
      const fails = await testProblem(p).catch(e => ['harness crash: ' + e.stack.split('\n').slice(0, 3).join(' | ')]);
      sols += (p.brute ? 1 : 0) + (p.optimal ? 1 : 0);
      if (fails.length) { bad++; failed.push(p.id); console.log(`✖ ${p.id}  (${p.title})`); fails.slice(0, 8).forEach(f => console.log('    ' + f)); }
      else { ok++; console.log(`✔ ${p.id}`); }
    }
  }));
  console.log(`\n${ok} passed, ${bad} failed — ${problems.length} problems, ${sols * langs.length} solution runs-sets, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  if (bad) { console.log('FAILED: ' + failed.join(', ')); process.exit(1); }
})();
