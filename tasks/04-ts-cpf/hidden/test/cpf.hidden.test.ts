import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidCpf } from '../src/cpf.ts';

test('valid CPFs', () => {
  for (const cpf of ['52998224725', '111.444.777-35', '935.411.347-80', '123.456.789-09']) {
    assert.equal(isValidCpf(cpf), true, cpf);
  }
});
test('invalid CPFs', () => {
  for (const cpf of ['529.982.247-24', '111.111.111-11', '00000000000', '123', '', '529.982.247-2a', '123.456.789-10']) {
    assert.equal(isValidCpf(cpf), false, cpf);
  }
});
