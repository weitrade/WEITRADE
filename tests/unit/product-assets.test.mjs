import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import nextConfig from "../../next.config.ts";
import {
  PRODUCT_ASSET_BUCKET,
  PRODUCT_IMAGE_EXTENSIONS,
  PRODUCT_IMAGE_PATH_PATTERN,
  PRODUCT_SIGNED_URL_EXPIRY_SECONDS,
  buildProductImagePath,
  isValidProductImagePath,
  parseProductImagePath,
} from "../../src/lib/products/assets.ts";

const UPLOADER = "123e4567-e89b-42d3-a456-426614174000";
const CLERK_UPLOADER = "user_2abcDEF1234567890xyz";
const SHOP = "123e4567-e89b-42d3-a456-426614174001";
const PRODUCT = "123e4567-e89b-42d3-a456-426614174002";
const IMAGE = "123e4567-e89b-42d3-a456-426614174003";

test("product asset bucket is private with a short signed URL lifetime", () => {
  assert.equal(PRODUCT_ASSET_BUCKET, "product-assets");
  assert.equal(PRODUCT_SIGNED_URL_EXPIRY_SECONDS, 900);
  assert.ok(PRODUCT_SIGNED_URL_EXPIRY_SECONDS > 0);
  assert.deepEqual([...PRODUCT_IMAGE_EXTENSIONS], ["png", "jpg", "webp"]);
});

test("buildProductImagePath creates the expected private object path", () => {
  const path = buildProductImagePath({
    uploaderId: UPLOADER,
    shopId: SHOP,
    productId: PRODUCT,
    imageId: IMAGE,
    extension: "webp",
  });

  assert.equal(path, `${UPLOADER}/${SHOP}/${PRODUCT}/${IMAGE}.webp`);
  assert.match(path, PRODUCT_IMAGE_PATH_PATTERN);
  assert.equal(isValidProductImagePath(path), true);
  assert.deepEqual(parseProductImagePath(path), {
    uploaderId: UPLOADER,
    shopId: SHOP,
    productId: PRODUCT,
    imageId: IMAGE,
    extension: "webp",
  });
});

test("buildProductImagePath accepts a Clerk uploader folder", () => {
  const path = buildProductImagePath({
    uploaderId: CLERK_UPLOADER,
    shopId: SHOP,
    productId: PRODUCT,
    imageId: IMAGE,
    extension: "png",
  });
  assert.equal(path, `${CLERK_UPLOADER}/${SHOP}/${PRODUCT}/${IMAGE}.png`);
  assert.equal(isValidProductImagePath(path), true);
  assert.equal(parseProductImagePath(path)?.uploaderId, CLERK_UPLOADER);
  assert.equal(isValidProductImagePath(`other/${SHOP}/${PRODUCT}/${IMAGE}.png`), false);
});

test("product image paths reject traversal, malformed ids and unsupported types", () => {
  const invalidPaths = [
    "",
    `${UPLOADER}/${SHOP}/${PRODUCT}/${IMAGE}.gif`,
    `${UPLOADER}/${SHOP}/${PRODUCT}/${IMAGE}.svg`,
    `${UPLOADER}/${SHOP}/${PRODUCT}/${IMAGE}.png/../escape.png`,
    `${UPLOADER}/${SHOP}/${PRODUCT}/${IMAGE}.png?token=abc`,
    `${UPLOADER.toUpperCase()}/${SHOP}/${PRODUCT}/${IMAGE}.png`,
    `${UPLOADER}/${SHOP}/../../${IMAGE}.png`,
    `https://example.supabase.co/storage/v1/object/sign/product-assets/${UPLOADER}/${SHOP}/${PRODUCT}/${IMAGE}.png`,
  ];

  for (const path of invalidPaths) {
    assert.equal(isValidProductImagePath(path), false, `${path} should be rejected`);
    assert.equal(parseProductImagePath(path), null);
  }

  assert.throws(
    () =>
      buildProductImagePath({
        uploaderId: "not-a-uuid",
        shopId: SHOP,
        productId: PRODUCT,
        imageId: IMAGE,
        extension: "png",
      }),
    /uploader id is invalid/,
  );
  assert.throws(
    () =>
      buildProductImagePath({
        uploaderId: CLERK_UPLOADER,
        shopId: "not-a-uuid",
        productId: PRODUCT,
        imageId: IMAGE,
        extension: "png",
      }),
    /lowercase UUIDs/,
  );
  assert.throws(
    () =>
      buildProductImagePath({
        uploaderId: UPLOADER,
        shopId: SHOP,
        productId: PRODUCT,
        imageId: IMAGE,
        extension: "gif",
      }),
    /png, jpg or webp/,
  );
});

test("Next.js image configuration allows private product-assets signed URLs only", () => {
  const patterns = nextConfig.images?.remotePatterns ?? [];
  assert.ok(
    patterns.some(
      (pattern) =>
        pattern.protocol === "https" &&
        pattern.hostname === "*.supabase.co" &&
        pattern.pathname === "/storage/v1/object/public/**",
    ),
    "existing public shop-assets image pattern is preserved",
  );
  assert.ok(
    patterns.some(
      (pattern) =>
        pattern.protocol === "https" &&
        pattern.hostname === "*.supabase.co" &&
        pattern.pathname === "/storage/v1/object/sign/product-assets/**",
    ),
    "signed product-assets URL pattern is allowed",
  );
  assert.equal(
    patterns.some((pattern) => pattern.pathname === "/storage/v1/object/public/product-assets/**"),
    false,
    "product-assets public URL paths are not allowed",
  );
});

test("storage migration keeps product-assets private and preserves shop-assets", async () => {
  const sql = await readFile(
    new URL("../../supabase/migrations/20261221000200_phase3_product_assets_storage.sql", import.meta.url),
    "utf8",
  );

  assert.match(sql, /'product-assets'/);
  assert.match(sql, /false,\s*\n\s*2621440,/);
  assert.match(sql, /'image\/png', 'image\/jpeg', 'image\/webp'/);
  assert.match(sql, /storage\.allow_any_operation/);
  assert.match(sql, /public\.product_asset_is_public\(name\)/);
  assert.match(sql, /public\.current_user_can_view_product_asset\(name\)/);
  assert.match(sql, /public\.current_user_can_upload_product_asset\(name\)/);
  assert.match(sql, /public\.current_user_can_delete_product_asset\(name\)/);
  assert.equal(
    /shop-assets/.test(sql.replace(/--.*$/gm, "")),
    false,
    "migration must not change the existing shop-assets bucket or policies",
  );
  assert.equal(
    /for update\s+to authenticated\s+using\s*\(\s*bucket_id = 'product-assets'/i.test(sql),
    false,
    "product-assets has no UPDATE storage policy",
  );
});
