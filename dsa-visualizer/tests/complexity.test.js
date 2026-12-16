const test = require('node:test');
const assert = require('node:assert');
const { fit } = require('../js/complexity.js');

const sizes = [8, 16, 32, 64, 128, 256, 512];
const mk = f => sizes.map(n => ({ n, y: Math.round(f(n)) }));

test('classifies clean growth curves', () => {
  assert.strictEqual(fit(mk(() => 7)).label, 'O(1)');
  assert.strictEqual(fit(mk(n => 4 * Math.log2(n) + 3)).label, 'O(log n)');
  assert.strictEqual(fit(mk(n => 3 * n + 5)).label, 'O(n)');
  assert.strictEqual(fit(mk(n => 2 * n * Math.log2(n) + 4)).label, 'O(n log n)');
  assert.strictEqual(fit(mk(n => n * n / 2 + 3 * n + 9)).label, 'O(n²)');
  assert.strictEqual(fit(mk(n => n * n * n + 10)).label, 'O(n³)');
});

test('constant overhead does not fool the fit (linear space with big offset)', () => {
  const pts = [4, 8, 12, 16, 20, 22].map(n => ({ n, y: n + 1 + 9 }));
  assert.strictEqual(fit(pts, { exp: false }).label, 'O(n)');
});

test('exponential growth is detected on small sizes', () => {
  const pts = [4, 8, 12, 16, 20, 22].map(n => ({ n, y: Math.round(3 * Math.pow(1.618, n)) }));
  assert.strictEqual(fit(pts).label, 'O(2ⁿ)');
});

test('needs at least 3 points', () => {
  assert.strictEqual(fit([{ n: 2, y: 1 }, { n: 4, y: 2 }]), null);
});

test('n log n is not mistaken for n (merge sort style counts with a linear term)', () => {
  const sizes2 = [8, 16, 32, 64, 128, 256, 512];
  const pts = sizes2.map(n => ({ n, y: Math.round(1.5 * n * Math.log2(n) + 6 * n + 9) }));
  assert.strictEqual(fit(pts).label, 'O(n log n)');
});

test('linear data with constant overhead stays O(n)', () => {
  const pts = [8, 16, 32, 64, 128, 256, 512].map(n => ({ n, y: 3 * n + 17 }));
  assert.strictEqual(fit(pts).label, 'O(n)');
});
