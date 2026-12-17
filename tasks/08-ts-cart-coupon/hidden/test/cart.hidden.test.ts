import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cartTotalCents } from '../src/cart.ts';
import { applyCoupon } from '../src/discount.ts';

test('no coupon', () => assert.equal(cartTotalCents([{ sku: 'a', priceCents: 999, qty: 3 }]), 2997));
test('zero percent', () => assert.equal(applyCoupon(1000, { code: 'Z', percentOff: 0 }), 1000));
test('free', () => assert.equal(applyCoupon(1000, { code: 'F', percentOff: 100 }), 0));
test('rounds to cents', () => assert.equal(applyCoupon(999, { code: 'Q', percentOff: 15 }), 849));
