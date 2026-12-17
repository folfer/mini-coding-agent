import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sumRange } from '../src/range.ts';

test('sums an inclusive range', () => {
  assert.equal(sumRange(1, 5), 15);
});
