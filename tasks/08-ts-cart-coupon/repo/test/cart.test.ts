import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cartTotalCents } from '../src/cart.ts';

test('applies a 10% coupon to the cart', () => {
  const items = [
    { sku: 'shirt', priceCents: 1000, qty: 2 },
    { sku: 'socks', priceCents: 500, qty: 1 },
  ];
  assert.equal(cartTotalCents(items, { code: 'DEZ', percentOff: 10 }), 2250);
});
