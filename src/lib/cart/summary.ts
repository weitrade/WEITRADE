import type { CartItemView } from "../data/cart";

export function groupByShop(items: CartItemView[]) {
  const groups = new Map<string, { id: string; name: string; lines: CartItemView[]; subtotal: number }>();
  for (const item of items) {
    const group = groups.get(item.shopId) ?? {
      id: item.shopId, name: item.shopName, lines: [], subtotal: 0,
    };
    group.lines.push(item);
    group.subtotal += item.lineTotalRwf;
    groups.set(item.shopId, group);
  }
  return [...groups.values()];
}

export function needsReview(item: CartItemView) {
  return !item.shopId || item.quantity < 1 || item.quantity > Math.min(1000, item.stockQuantity);
}
