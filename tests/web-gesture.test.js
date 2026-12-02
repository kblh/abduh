import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointsFromPath } from '../public/app/ui/gesture.js';

test('pointsFromPath removes duplicates and keeps order', () => {
  assert.deepEqual(pointsFromPath([0, 0, 1, 1, 0, 2, 5, 5, 8]), [0, 1, 2, 5, 8]);
});

test('pointsFromPath ignores out-of-range and non-integer hits', () => {
  assert.deepEqual(pointsFromPath([0, -1, 9, 1.5, NaN, 4]), [0, 4]);
});
