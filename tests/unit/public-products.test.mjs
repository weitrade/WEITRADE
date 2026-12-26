import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";

import { CATEGORY_SLUGS } from "../../src/config/marketplace.ts";
import {
  PRODUCT_CATEGORY_SLUGS,
} from "../../src/lib/validation/product.ts";
import {
  PUBLIC_PRODUCT_SORTS,
  normalizePublicProductQuery,
  publicProductSortLabel,
} from "../../src/lib/products/public-query.ts";

test("public product categories match marketplace configuration", () => {
  assert.deepEqual([...PRODUCT_CATEGORY_SLUGS], [...CATEGORY_SLUGS]);
});

test("normalizePublicProductQuery sanitizes and defaults inputs", () => {
  const result = normalizePublicProductQuery({
    query: "  <script>alert(1)</script> lamp  ",
    category: "INVALID",
    shop: "Bad Shop",
    sort: "unknown",
    page: "0",
    pageSize: "1000",
  });

  assert.equal(result.query, "script alert 1 script lamp");
  assert.equal(result.category, null);
  assert.equal(result.shop, null);
  assert.equal(result.sort, "newest");
  assert.equal(result.page, 1);
  assert.equal(result.pageSize, 48);
});

test("normalizePublicProductQuery accepts valid filters and bounds pagination", () => {
  const result = normalizePublicProductQuery({
    query: "lamp",
    category: "home",
    shop: "aline-home",
    sort: "price_asc",
    page: "2",
    pageSize: "24",
  });

  assert.equal(result.query, "lamp");
  assert.equal(result.category, "home");
  assert.equal(result.shop, "aline-home");
  assert.equal(result.sort, "price_asc");
  assert.equal(result.page, 2);
  assert.equal(result.pageSize, 24);
  assert.equal(publicProductSortLabel(result.sort), "Price: low to high");
});

test("public product sort values are stable", () => {
  assert.deepEqual([...PUBLIC_PRODUCT_SORTS], [
    "newest",
    "price_asc",
    "price_desc",
    "name",
  ]);
});

test("public product routes exist", async () => {
  const files = [
    "src/app/(public)/products/(list)/page.tsx",
    "src/app/(public)/products/(list)/loading.tsx",
    "src/app/(public)/products/[id]/page.tsx",
    "src/app/(public)/products/[id]/not-found.tsx",
  ];

  for (const file of files) {
    const source = await readFile(resolve(process.cwd(), file), "utf8");
    assert.ok(source.trim().length > 0, `${file} is not empty`);
  }
});

test("public product data enforces published and approved shop filters", async () => {
  const source = await readFile(
    resolve(process.cwd(), "src/lib/data/public-products.ts"),
    "utf8",
  );
  assert.match(source, /status.*published/);
  assert.match(source, /shops!inner/);
  assert.match(source, /shops\.status/);
  assert.match(source, /getSignedProductImages/);
});
