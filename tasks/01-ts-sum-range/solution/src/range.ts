/** Sum of all integers from `from` to `to`, both inclusive. Works when from > to too. */
export function sumRange(from: number, to: number): number {
  const [lo, hi] = from <= to ? [from, to] : [to, from];
  let total = 0;
  for (let i = lo; i <= hi; i++) total += i;
  return total;
}
