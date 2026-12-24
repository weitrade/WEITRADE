import test from "node:test";
import assert from "node:assert/strict";
import { discoveryUrl } from "../../src/lib/products/discovery.ts";
import { normalizePublicProductQuery } from "../../src/lib/products/public-query.ts";

const filters = {
  ...normalizePublicProductQuery({
    query: "table lamp", category: "home", shop: "shop-one", sort: "price_desc", pageSize: 24, page: 2,
  }),
  inStock: true, shopPage: 3,
};

test("pagination preserves the other result set and all selections", () => {
  const link = new URL(discoveryUrl("search", filters, { shopPage: 4 }), "https://example.invalid");
  assert.deepEqual(Object.fromEntries(link.searchParams), {
    q: "table lamp", category: "home", shop: "shop-one", sort: "price_desc",
    stock: "1", pageSize: "24", page: "2", shopPage: "4",
  });
  assert.equal(filters.shopPage, 3);
});

test("one removable filter leaves the others intact and resets both pages", () => {
  assert.equal(discoveryUrl("products", filters, { category: null, page: 1, shopPage: 1 }),
    "/products?q=table+lamp&shop=shop-one&sort=price_desc&stock=1&pageSize=24");
});

test("the default discovery route has no stale query parameters", () => {
  assert.equal(discoveryUrl("search", { ...normalizePublicProductQuery(), inStock: false, shopPage: 1 }), "/search");
});
