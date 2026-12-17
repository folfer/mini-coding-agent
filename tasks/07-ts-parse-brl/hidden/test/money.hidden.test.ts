import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatBRL, parseBRL } from '../src/money.ts';

test('one decimal digit', () => assert.equal(parseBRL('1.234,5'), 1234.5));
test('negative', () => assert.equal(parseBRL('-R$ 10,00'), -10));
test('millions', () => assert.equal(parseBRL('R$ 1.000.000,00'), 1000000));
test('cents only', () => assert.equal(parseBRL('0,99'), 0.99));
test('round trip', () => assert.equal(parseBRL(formatBRL(1234.56)), 1234.56));
test('format still works', () => assert.equal(formatBRL(-1234.5), '-R$ 1.234,50'));
