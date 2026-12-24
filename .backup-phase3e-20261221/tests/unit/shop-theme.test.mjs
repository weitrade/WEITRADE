import assert from "node:assert/strict";
import test from "node:test";

import { CATEGORY_SLUGS } from "../../src/config/marketplace.ts";
import {
  BRAND_COLOR_IDS,
  BRAND_PALETTE_LIST,
  BRAND_PALETTES,
  getBrandPalette,
} from "../../src/config/shop-theme.ts";
import { SHOP_BRAND_COLORS } from "../../src/lib/validation/shop.ts";

test("approved palette identifiers stay in sync across config and validation", () => {
  assert.deepEqual([...BRAND_COLOR_IDS], [...SHOP_BRAND_COLORS]);
  assert.deepEqual(
    BRAND_PALETTE_LIST.map((palette) => palette.id),
    [...BRAND_COLOR_IDS],
  );
  assert.equal(BRAND_PALETTE_LIST.length, 8);
});

test("every approved palette defines accessible, well-formed theme tokens", () => {
  const hex = /^#[0-9a-f]{6}$/i;
  const labels = new Set();

  for (const id of BRAND_COLOR_IDS) {
    const palette = BRAND_PALETTES[id];
    assert.equal(palette.id, id);
    assert.ok(palette.label.length > 0, `${id} needs a label`);
    assert.ok(!labels.has(palette.label), `${id} label must be unique`);
    labels.add(palette.label);
    assert.ok(palette.hint.length > 0, `${id} needs a hint`);
    assert.match(palette.primary, hex);
    assert.match(palette.deep, hex);
    assert.match(palette.soft, hex);
    assert.match(palette.onSoft, hex);
    assert.match(palette.border, hex);
    assert.equal(getBrandPalette(id).id, id);
  }
});

test("unknown or missing brand colours fall back to forest", () => {
  assert.equal(getBrandPalette("purple").id, "forest");
  assert.equal(getBrandPalette(null).id, "forest");
  assert.equal(getBrandPalette(undefined).id, "forest");
  assert.equal(getBrandPalette("").id, "forest");
});

test("marketplace categories match the shop validation category list", () => {
  assert.deepEqual([...CATEGORY_SLUGS], [
    "electronics",
    "fashion",
    "beauty",
    "home",
    "food",
    "health",
    "baby",
    "sports",
    "other",
  ]);
});
