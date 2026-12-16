// The single discount rule: only a valid previous price produces a percentage.
export function discountPercent(price: number, oldPrice?: number) {
  if (oldPrice === undefined || oldPrice <= price) return undefined;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}
