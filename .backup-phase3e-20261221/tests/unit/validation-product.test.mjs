import assert from "node:assert/strict";
import test from "node:test";

import { CATEGORY_SLUGS } from "../../src/config/marketplace.ts";
import {
  PRODUCT_CATEGORY_SLUGS,
  PRODUCT_DESCRIPTION_MAX,
  PRODUCT_DESCRIPTION_MIN_FOR_PUBLISH,
  PRODUCT_NAME_MAX,
  PRODUCT_NAME_MIN,
  PRODUCT_PRICE_RWF_MAX,
  PRODUCT_STATUSES,
  PRODUCT_STOCK_MAX,
  productFormSchema,
  productImageMetadataSchema,
  productPublicationSchema,
  productValuesFromFormData,
} from "../../src/lib/validation/product.ts";

function minimalDraft(overrides = {}) {
  return {
    name: "Solar Reading Lamp",
    description: "",
    category: "home",
    priceRwf: "0",
    stockQuantity: "0",
    sku: "",
    ...overrides,
  };
}

function completeProduct(overrides = {}) {
  return minimalDraft({
    description: "A rechargeable solar reading lamp with a bright LED panel and USB charging port.",
    priceRwf: "15000",
    stockQuantity: "8",
    sku: "lamp-001",
    ...overrides,
  });
}

test("product validation constants match the marketplace configuration", () => {
  assert.deepEqual([...PRODUCT_CATEGORY_SLUGS], [...CATEGORY_SLUGS]);
  assert.deepEqual([...PRODUCT_STATUSES], ["draft", "published", "archived", "suspended"]);
  assert.equal(PRODUCT_NAME_MIN, 2);
  assert.equal(PRODUCT_NAME_MAX, 120);
  assert.equal(PRODUCT_DESCRIPTION_MIN_FOR_PUBLISH, 20);
  assert.equal(PRODUCT_DESCRIPTION_MAX, 4000);
  assert.equal(PRODUCT_PRICE_RWF_MAX, 1_000_000_000);
  assert.equal(PRODUCT_STOCK_MAX, 1_000_000_000);
});

test("productFormSchema accepts incomplete drafts and normalizes SKU", () => {
  const draft = productFormSchema.parse(minimalDraft());
  assert.equal(draft.description, null);
  assert.equal(draft.priceRwf, 0);
  assert.equal(draft.stockQuantity, 0);
  assert.equal(draft.sku, null);

  const complete = productFormSchema.parse(completeProduct());
  assert.equal(complete.sku, "LAMP-001");
  assert.equal(complete.priceRwf, 15000);
  assert.equal(complete.stockQuantity, 8);
});

test("productFormSchema rejects invalid product input", () => {
  assert.equal(productFormSchema.safeParse(minimalDraft({ name: "A" })).success, false);
  assert.equal(productFormSchema.safeParse(minimalDraft({ name: "x".repeat(121) })).success, false);
  assert.equal(productFormSchema.safeParse(minimalDraft({ category: "unknown" })).success, false);
  assert.equal(productFormSchema.safeParse(minimalDraft({ priceRwf: "-1" })).success, false);
  assert.equal(productFormSchema.safeParse(minimalDraft({ priceRwf: "12.50" })).success, false);
  assert.equal(productFormSchema.safeParse(minimalDraft({ priceRwf: "1000000001" })).success, false);
  assert.equal(productFormSchema.safeParse(minimalDraft({ stockQuantity: "-1" })).success, false);
  assert.equal(productFormSchema.safeParse(minimalDraft({ stockQuantity: "1.5" })).success, false);
  assert.equal(productFormSchema.safeParse(minimalDraft({ sku: "bad sku!" })).success, false);
  assert.equal(productFormSchema.safeParse(minimalDraft({ sku: "x".repeat(65) })).success, false);
  assert.equal(
    productFormSchema.safeParse(minimalDraft({ description: "x".repeat(4001) })).success,
    false,
  );
});

test("productPublicationSchema requires a description and positive price", () => {
  assert.equal(productPublicationSchema.safeParse(completeProduct()).success, true);

  const noDescription = productPublicationSchema.safeParse(
    completeProduct({ description: "" }),
  );
  assert.equal(noDescription.success, false);
  assert.equal(
    productPublicationSchema.safeParse(completeProduct({ description: "Too short" })).success,
    false,
  );

  const zeroPrice = productPublicationSchema.safeParse(completeProduct({ priceRwf: "0" }));
  assert.equal(zeroPrice.success, false);
  assert.ok(
    zeroPrice.error.issues.some((issue) => issue.path[0] === "priceRwf"),
    "zero price is rejected on the price field",
  );

  assert.equal(
    productPublicationSchema.safeParse(completeProduct({ stockQuantity: "0" })).success,
    true,
    "out-of-stock products may still be published",
  );
});

test("productImageMetadataSchema bounds alt text and position", () => {
  assert.deepEqual(productImageMetadataSchema.parse({ altText: "", position: "" }), {
    altText: null,
    position: 0,
  });
  assert.deepEqual(
    productImageMetadataSchema.parse({ altText: "  Lamp on a desk  ", position: "3" }),
    { altText: "Lamp on a desk", position: 3 },
  );
  assert.equal(
    productImageMetadataSchema.safeParse({ altText: "x".repeat(201), position: "0" }).success,
    false,
  );
  assert.equal(
    productImageMetadataSchema.safeParse({ altText: "Lamp", position: "21" }).success,
    false,
  );
});

test("productValuesFromFormData reads only whitelisted product fields", () => {
  const formData = new FormData();
  formData.set("name", "Solar Lamp");
  formData.set("priceRwf", "15000");
  formData.set("status", "published");
  formData.set("shop_id", "forged");

  const values = productValuesFromFormData(formData);
  assert.deepEqual(Object.keys(values).sort(), [
    "category",
    "description",
    "name",
    "priceRwf",
    "sku",
    "stockQuantity",
  ]);
  assert.equal(values.name, "Solar Lamp");
  assert.equal(values.category, "");
  assert.equal("status" in values, false);
  assert.equal("shop_id" in values, false);
});
