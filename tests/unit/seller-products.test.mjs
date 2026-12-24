import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";

import { sellerNav } from "../../src/config/navigation.ts";
import { sellerPlannedSections } from "../../src/config/planned.ts";

test("seller Products navigation is active and not planned", () => {
  const productsItem = sellerNav.find((item) => item.href === "/seller/products");
  assert.ok(productsItem, "Products item exists in seller navigation");
  assert.equal(productsItem.planned, undefined, "Products is no longer marked planned");
  assert.equal(sellerPlannedSections.products, undefined, "Products is removed from planned sections");
  assert.ok(sellerPlannedSections.orders, "unbuilt seller sections stay planned");
});

test("seller product routes exist", async () => {
  const files = [
    "src/app/seller/(workspace)/products/page.tsx",
    "src/app/seller/(workspace)/products/loading.tsx",
    "src/app/seller/(workspace)/products/new/page.tsx",
    "src/app/seller/(workspace)/products/[id]/edit/page.tsx",
  ];

  for (const file of files) {
    const source = await readFile(resolve(process.cwd(), file), "utf8");
    assert.ok(source.trim().length > 0, `${file} is not empty`);
  }
});

test("product server actions use audited RPCs and private upload settings", async () => {
  const actions = await readFile(
    resolve(process.cwd(), "src/lib/seller/product-actions.ts"),
    "utf8",
  );

  assert.match(actions, /rpc\("publish_product"/);
  assert.match(actions, /rpc\("archive_product"/);
  assert.match(actions, /PRODUCT_ASSET_BUCKET/);
  assert.match(actions, /upsert:\s*false/);
  assert.match(actions, /validateShopImage/);
  assert.match(actions, /getSellerProductContext/);
  assert.equal(
    /\bSUPABASE_SERVICE_ROLE|\bservice_role\b/.test(actions),
    false,
    "server actions must not use a privileged Supabase key",
  );
  assert.equal(
    /\.update\(\s*\{[^}]*\bstatus\b/s.test(actions),
    false,
    "server actions must not write product status directly",
  );
  assert.equal(
    /\.insert\(\s*\{[^}]*\bstatus\b/s.test(actions),
    false,
    "server actions must not set product status on insert",
  );
});

test("product pages do not trust client status or shop ownership for writes", async () => {
  const editPage = await readFile(
    resolve(process.cwd(), "src/app/seller/(workspace)/products/[id]/edit/page.tsx"),
    "utf8",
  );
  const newPage = await readFile(
    resolve(process.cwd(), "src/app/seller/(workspace)/products/new/page.tsx"),
    "utf8",
  );

  assert.match(editPage, /getSellerProductById/);
  assert.match(editPage, /ProductStatusActions/);
  assert.match(editPage, /ProductImageManager/);
  assert.match(editPage, /readOnly=\{readOnly\}/);
  assert.match(newPage, /getSellerProductContext/);
  assert.match(newPage, /shop\.canManage/);
});
