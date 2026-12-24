import test from "node:test";
import assert from "node:assert/strict";
import { groupByShop, needsReview } from "../../src/lib/cart/summary.ts";

const line = { shopId: "a", shopName: "Shop", lineTotalRwf: 300, stockQuantity: 3, quantity: 3 };

test("cart groups by shop ID even when names match and retains line totals", () => {
  const groups = groupByShop([line, { ...line, shopId: "b" }, line]);
  assert.deepEqual(groups.map(g => [g.id, g.subtotal, g.lines.length]), [["a", 600, 2], ["b", 300, 1]]);
  assert.deepEqual(groupByShop([]), []);
});

test("checkout needs review for missing shop, depleted stock and invalid quantities", () => {
  assert.equal(needsReview(line), false);
  for (const change of [{shopId:""}, {stockQuantity:0}, {quantity:4}, {quantity:0}, {quantity:1001,stockQuantity:2000}]) {
    assert.equal(needsReview({...line,...change}),true);
  }
});
