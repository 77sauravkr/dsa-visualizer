#!/usr/bin/env node
// Builds dsa-visualizer/catalog/*.json: number, name, difficulty and link of each problem. No statements are stored.
//   node tools/build-catalog.js                 all four sites
//   node tools/build-catalog.js leetcode tuf    only these
// It asks slowly, and stops at the first refusal instead of working around it.
'use strict';
const fs = require('fs'), path = require('path');
require('net').setDefaultAutoSelectFamilyAttemptTimeout(5000);      // the 250 ms default gives up on slow links
const OUT = path.join(__dirname, '../dsa-visualizer/catalog');
const wait = ms => new Promise(r => setTimeout(r, ms));
async function get(url, opts) {
  const r = await fetch(url, Object.assign({ signal: AbortSignal.timeout(30000) }, opts));
  if (!r.ok) throw new Error(`${new URL(url).hostname} answered ${r.status}`);
  return opts && opts.text ? r.text() : r.json();
}
const level = d => ({ school: 1, basic: 1, easy: 1, medium: 2, moderate: 2, hard: 3, ninja: 3 })[String(d || '').toLowerCase()] || 0;

// every row is [number, name, slug, difficulty 0-3, premium 0|1]
const SOURCES = {
  async leetcode() {
    const rows = [];
    for (let skip = 0, total = 1; skip < total; skip += 100) {
      const j = await get('https://leetcode.com/graphql', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query: `query { questionList(categorySlug: "", limit: 100, skip: ${skip}, filters: {}) { totalNum data { questionFrontendId title titleSlug difficulty isPaidOnly } } }` }) });
      const page = j.data.questionList; total = page.totalNum;
      if (!page.data.length) break;
      rows.push(...page.data.map(q => [+q.questionFrontendId, q.title, q.titleSlug, level(q.difficulty), +q.isPaidOnly]));
      await wait(400);
    }
    return rows;
  },
  async gfg() {
    const rows = [];
    for (let page = 1; page; ) {
      const j = await get(`https://practiceapi.geeksforgeeks.org/api/vr/problems/?pageMode=explore&page=${page}&sortBy=submissions`);
      rows.push(...j.results.map(q => [q.id, q.problem_name, q.slug, level(q.difficulty), 0]));
      page = j.next; await wait(400);
    }
    return rows;
  },
  async tuf() {                                            // from the public sitemap: names come from the link
    const xml = await get('https://takeuforward.org/sitemap.xml', { text: true });
    const slugs = [...new Set([...xml.matchAll(/<loc>https:\/\/takeuforward\.org\/practice\/dsa\/([^<\/]+)<\/loc>/g)].map(m => m[1]))].sort((a, b) => a.localeCompare(b));
    return slugs.map((s, i) => [i + 1, s.split('-').filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' '), s, 0, 0]);
  },
  async ninjas() {
    const rows = new Map();
    for (let page = 1; page <= 200; page++) {
      const j = await get(`https://api.codingninjas.com/api/v3/public_section/all_problems?count=100&page=${page}`);
      const list = (j.data && j.data.problem_list) || [], before = rows.size;
      for (const q of list) if (q.slug) rows.set(q.slug, [q.id, q.name, q.slug, level(q.difficulty), 0]);
      if (rows.size === before) break;
      await wait(400);
    }
    return [...rows.values()];
  }
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SOURCES);
  for (const name of wanted) {
    if (!SOURCES[name]) { console.error(`Unknown site: ${name}`); process.exitCode = 1; continue; }
    try {
      const rows = (await SOURCES[name]()).sort((a, b) => a[0] - b[0]);
      if (!rows.length) throw new Error('got an empty list, keeping the old file');
      fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify({ updated: new Date().toISOString().slice(0, 10), rows }));
      console.log(`${name}: ${rows.length} problems`);
    } catch (e) { console.error(`${name}: ${e.message}`); process.exitCode = 1; }
  }
})();
