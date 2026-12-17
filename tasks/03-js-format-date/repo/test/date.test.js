import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDateBR } from '../src/date.js';

test('formats a date', () => {
  assert.equal(formatDateBR(new Date(2026, 11, 17)), '17/12/2026');
});
