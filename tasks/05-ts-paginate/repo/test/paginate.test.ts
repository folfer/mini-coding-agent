import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginate } from '../src/paginate.ts';

test('first page', () => {
  assert.deepEqual(paginate([1, 2, 3, 4, 5], 1, 2), { items: [1, 2], page: 1, totalPages: 3 });
});
