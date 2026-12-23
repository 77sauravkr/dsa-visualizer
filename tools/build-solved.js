#!/usr/bin/env node
// Builds dsa-visualizer/catalog/solved.json from tests/sheet: every problem the test runner proves, as readable code.
//   node tools/build-solved.js
'use strict';
const fs = require('fs'), path = require('path');
const APP = path.join(__dirname, '../dsa-visualizer'), SHEET = path.join(APP, 'tests/sheet');
const TOPICS = { arr: 'Arrays', str: 'Strings', ll: 'Linked list', tree: 'Trees', sort: 'Sorting', bs: 'Binary search', rec: 'Recursion and backtracking', stk: 'Stack', win: 'Two pointers and windows', gr: 'Greedy', bit: 'Bits and maths', math: 'Bits and maths', dp: 'Dynamic programming', gph: 'Graphs', heap: 'Heap', hash: 'Hashing', mat: 'Matrix' };

// the test files keep each solution on one line; spread it out: one statement per line, four spaces per block
function pretty(src) {
  const out = []; let line = '', depth = 0, round = 0, lists = [];
  const flush = () => { if (line.trim()) out.push('    '.repeat(Math.max(0, depth)) + line.trim()); line = ''; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'") { let j = i + 1; while (src[j] !== c) j += src[j] === '\\' ? 2 : 1; line += src.slice(i, j + 1); i = j; continue; }
    if (c === '\n') { if (!round) flush(); else line += ' '; continue; }
    if (c === '(' || c === '[') round++; else if (c === ')' || c === ']') round--;
    if (c === '{') {
      // a block follows ")", "else", "do", a type name or a lambda arrow; anything else is a list of values
      const block = lists.length === 0 && /(\)|\belse|\bdo|\btry|->|\bconst|\bpublic|(struct|class|enum)\s+\w+[^=;]*)\s*$/.test(line);
      if (block && !round) { line += c; flush(); depth++; } else { line += c; lists.push(round); }
      continue;
    }
    if (c === '}') {
      if (lists.length) { lists.pop(); line += c; continue; }
      flush(); depth--;
      const rest = src.slice(i + 1).match(/^\s*(else\b|while\s*\([^{}]*\)\s*;|catch\b|;|\)\s*;?)/);
      line = '}';
      if (rest) { line += /^\s*[;)]/.test(rest[0]) ? '' : ' '; while (/\s/.test(src[i + 1])) i++; } else flush();
      continue;
    }
    line += c;
    if (c === ';' && !round && !lists.length) flush();
  }
  flush();
  return out.join('\n');
}
const inner = s => s.split('\n').map(l => (l ? '    ' + l : l)).join('\n');
const cpp = body => (/\bclass Solution\b/.test(body) ? pretty(body) : `class Solution {\npublic:\n${inner(pretty(body))}\n};`);
const java = body => (/\bclass Solution\b/.test(body) ? pretty(body) : `class Solution {\n${inner(pretty(body))}\n}`);

function build() {
  const about = require(path.join(SHEET, 'about.js')), topics = [], rows = [], items = {};
  for (const f of fs.readdirSync(SHEET).filter(x => /^batch.*\.js$/.test(x)).sort()) for (const p of require(path.join(SHEET, f))) {
    const topic = TOPICS[p.id.split('-')[0]], info = about[p.id];
    if (!topic || !info) throw new Error('no topic or description for ' + p.id);
    if (!topics.includes(topic)) topics.push(topic);
    const title = p.title.replace(/\s*[:(][^:(]*\bvs\b.*$/, '');
    rows.push([rows.length + 1, title, p.id, info.diff, 0, [topics.indexOf(topic)], []]);
    items[p.id] = { text: info.text, entry: p.entry, tests: p.tests.map((t, i) => [t.join('\n'), (p.expected || [])[i] || '']), gen: p.gen || '', sizes: (p.sizes || []).join(', '),
      brute: { cpp: cpp(p.brute.cpp), java: java(p.brute.java) }, optimal: { cpp: cpp(p.optimal.cpp), java: java(p.optimal.java) }, time: p.complexity || {} };
  }
  return { updated: new Date().toISOString().slice(0, 10), topics, companies: [], rows, items };
}
module.exports = { build, pretty, cpp, java };
if (require.main === module) {
  const out = build(), file = path.join(APP, 'catalog/solved.json');
  fs.writeFileSync(file, JSON.stringify(out));
  console.log(`${out.rows.length} problems, ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
}
