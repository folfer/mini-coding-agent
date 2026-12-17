import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify } from '../src/slugify.ts';

test('punctuation and dashes', () => assert.equal(slugify('São Paulo — Centro!'), 'sao-paulo-centro'));
test('trims and collapses', () => assert.equal(slugify('  Ação & Reação  '), 'acao-reacao'));
test('cedilla and uppercase', () => assert.equal(slugify('ÇÃO'), 'cao'));
test('symbols between words', () => assert.equal(slugify('C++ e Node.js'), 'c-e-node-js'));
test('empty results', () => {
  assert.equal(slugify(''), '');
  assert.equal(slugify('---'), '');
});
