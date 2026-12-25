// Compare only synthetic Poisson interval endpoints across JS math runtimes.
// Everything else (including an unbounded null or exact zero) stays exact.
import assert from 'node:assert/strict';

export function assertIntervalParity(actual, expected, key) {
  const a = actual[key], b = expected[key];
  assert.ok(Array.isArray(a) && Array.isArray(b), key);
  assert.equal(a.length, b.length, key);
  assert.equal(a.length, 2, key);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    assert.ok(Number.isFinite(a[i]) && Number.isFinite(b[i]) &&
      a[i] > 0 && b[i] > 0 &&
      Math.abs(a[i] - b[i]) <= 1e-12 * Math.abs(b[i]),
    `${key}[${i}]: ${a[i]} != ${b[i]}`);
  }
  assert.deepEqual({...actual, [key]: b}, expected);
}
