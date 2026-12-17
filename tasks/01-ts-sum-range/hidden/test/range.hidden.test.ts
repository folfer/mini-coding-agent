import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sumRange } from '../src/range.ts';

test('single element', () => assert.equal(sumRange(3, 3), 3));
test('reversed bounds', () => assert.equal(sumRange(5, 1), 15));
test('negative numbers', () => assert.equal(sumRange(-2, 2), 0));
test('larger range', () => assert.equal(sumRange(0, 100), 5050));
