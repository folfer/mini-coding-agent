export type Coupon = { code: string; percentOff: number };

/** Applies a percentage coupon to a price in cents. The result is rounded to whole cents. */
export function applyCoupon(priceCents: number, coupon: Coupon): number {
  return Math.round(priceCents * (1 - coupon.percentOff / 100));
}
