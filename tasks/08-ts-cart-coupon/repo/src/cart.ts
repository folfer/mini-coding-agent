import { applyCoupon, type Coupon } from './discount.ts';

export type Item = { sku: string; priceCents: number; qty: number };

export function cartTotalCents(items: Item[], coupon?: Coupon): number {
  const subtotal = items.reduce((sum, i) => sum + i.priceCents * i.qty, 0);
  return coupon ? applyCoupon(subtotal, coupon) : subtotal;
}
