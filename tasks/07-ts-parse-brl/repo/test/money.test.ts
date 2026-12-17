import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBRL } from '../src/money.ts';

test('parses thousands', () => {
  assert.equal(parseBRL('R$ 1.234,56'), 1234.56);
});
