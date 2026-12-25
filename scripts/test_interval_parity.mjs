import assert from 'node:assert/strict';
import {assertIntervalParity as check} from './assert_interval_parity.mjs';

const box = (lower, upper, scope = 'synthetic') => ({bounds:[lower,upper],scope});
const expected = box(0.012110463927198226, 3);
check(box(0.012110463927198233, 3), expected, 'bounds');
check(box(0, null), box(0, null), 'bounds');
assert.throws(() => check(box(0.0121105, 3), expected, 'bounds'));
assert.throws(() => check(box(0, 3), expected, 'bounds'));
assert.throws(() => check(box(1e-16, null), box(0, null), 'bounds'));
assert.throws(() => check(box(0, 5), box(0, null), 'bounds'));
assert.throws(() => check(box(...expected.bounds, 'catalogue'), expected, 'bounds'));
assert.throws(() => check({bounds:[1],scope:'synthetic'}, expected, 'bounds'));
console.log('8 interval-parity cases passed (2 accept, 6 reject).');
