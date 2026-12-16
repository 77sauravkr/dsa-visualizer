// The six built-in examples, brute force + optimal, in JS / C++ / Java: result must match the expected output.
const test = require('node:test');
const assert = require('node:assert');
const { runLang, lit, same } = require('./harness.js');
const EX = require('../js/examples.js');

for (const ex of EX) {
  if (ex.program) continue;                          // whole programs are covered by program.test.js
  for (const sol of ['a', 'b']) {
    for (const lang of ['js', 'cpp', 'java', 'py']) {
      if (!ex[sol] || !ex[sol][lang]) continue;     // design problems have no JS reference run
      test(`${ex.entry} / ${ex[sol].label} / ${lang}`, { timeout: 120000 }, async () => {
        const r = await runLang(lang, ex[sol][lang], ex.entry, ex.args.split('\n'));
        assert.strictEqual(r.error, null, r.error && r.error.message);
        assert.ok(same(r.value, lit(ex.expected)), `got ${JSON.stringify(r.value)} expected ${ex.expected}`);
        assert.ok(r.steps.length > 0 && r.stats.steps > 0, 'no steps recorded');
      });
    }
  }
}
