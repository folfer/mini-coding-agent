import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidCpf } from '../src/cpf.ts';

test('accepts a valid formatted CPF', () => {
  assert.equal(isValidCpf('529.982.247-25'), true);
});
