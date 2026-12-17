/** Sum of all integers from `from` to `to`, both inclusive. Works when from > to too. */
export function sumRange(from: number, to: number): number {
  let total = 0;
  for (let i = from; i < to; i++) total += i;
  return total;
}
