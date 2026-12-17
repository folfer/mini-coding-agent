import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDateBR } from '../src/date.js';

test('pads day and month', () => assert.equal(formatDateBR(new Date(2026, 0, 5)), '05/01/2026'));
test('leap day', () => assert.equal(formatDateBR(new Date(2024, 1, 29)), '29/02/2024'));
test('october', () => assert.equal(formatDateBR(new Date(1999, 9, 1)), '01/10/1999'));
