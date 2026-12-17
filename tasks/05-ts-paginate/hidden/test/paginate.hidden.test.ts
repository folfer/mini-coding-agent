import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginate } from '../src/paginate.ts';

const five = [1, 2, 3, 4, 5];
test('last partial page', () => assert.deepEqual(paginate(five, 3, 2).items, [5]));
test('past the end', () => assert.deepEqual(paginate(five, 4, 2).items, []));
test('empty list', () => assert.deepEqual(paginate([], 1, 10), { items: [], page: 1, totalPages: 0 }));
test('exact multiple', () => assert.deepEqual(paginate([1, 2, 3, 4], 2, 2), { items: [3, 4], page: 2, totalPages: 2 }));
