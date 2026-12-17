import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify } from '../src/slugify.ts';

test('doc example', () => {
  assert.equal(slugify('Promoção de Verão 2026!'), 'promocao-de-verao-2026');
});
