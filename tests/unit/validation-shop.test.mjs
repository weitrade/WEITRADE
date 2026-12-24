import assert from "node:assert/strict";
import test from "node:test";

import { CATEGORY_SLUGS } from "../../src/config/marketplace.ts";
import {
  MAX_SHOP_DESCRIPTION,
  MIN_SHOP_DESCRIPTION_FOR_REVIEW,
  RESERVED_SHOP_SLUGS,
  SHOP_ASSET_URL_PATTERN,
  SHOP_BRAND_COLORS,
  SHOP_CATEGORY_SLUGS,
  SHOP_SLUG_MAX,
  SHOP_SLUG_MIN,
  getShopSlugError,
  isValidHttpsUrl,
  normalizeShopSlug,
  shopFormSchema,
  shopSubmissionSchema,
  shopValuesFromFormData,
} from "../../src/lib/validation/shop.ts";

const PNG_ID = "123e4567-e89b-12d3-a456-426614174000";
const LOGO_ID = "123e4567-e89b-12d3-a456-426614174001";
const COVER_ID = "123e4567-e89b-12d3-a456-426614174002";
const LOGO_URL = `https://abcdefghijklmnop.supabase.co/storage/v1/object/public/shop-assets/${PNG_ID}/logo-${LOGO_ID}.png`;
const COVER_URL = `https://abcdefghijklmnop.supabase.co/storage/v1/object/public/shop-assets/${PNG_ID}/cover-${COVER_ID}.webp`;

function minimalDraft(overrides = {}) {
  return {
    name: "Kigali Home & Living",
    slug: "kigali-home",
    description: "",
    category: "",
    brandColor: "forest",
    fontFamily: "manrope",
    openingHours: "",
    addressLine: "",
    city: "",
    district: "",
    country: "RW",
    latitude: "",
    longitude: "",
    contactEmail: "",
    contactPhone: "",
    contactWhatsapp: "",
    websiteUrl: "",
    logoUrl: "",
    coverImageUrl: "",
    ...overrides,
  };
}

function completeShop(overrides = {}) {
  return minimalDraft({
    description: "Thoughtfully chosen homeware and decor for modern Rwandan homes.",
    category: "home",
    openingHours: "Mon–Sat · 9:00–19:00",
    addressLine: "KG 11 Ave, Kimihurura",
    city: "Kigali",
    district: "Gasabo",
    contactEmail: "hello@kigalihome.rw",
    contactPhone: "+250 788 000 000",
    websiteUrl: "https://kigalihome.rw",
    logoUrl: LOGO_URL,
    coverImageUrl: COVER_URL,
    ...overrides,
  });
}

test("shop validation constants match the app configuration", () => {
  assert.deepEqual([...SHOP_BRAND_COLORS].sort(), [
    "forest",
    "terracotta",
    "gold",
    "ocean",
    "plum",
    "rose",
    "sage",
    "ink",
  ].sort());
  assert.deepEqual([...SHOP_CATEGORY_SLUGS], [...CATEGORY_SLUGS]);
  assert.equal(SHOP_SLUG_MIN, 3);
  assert.equal(SHOP_SLUG_MAX, 48);
  assert.equal(MIN_SHOP_DESCRIPTION_FOR_REVIEW, 20);
  assert.ok(MAX_SHOP_DESCRIPTION >= 1000);
});

test("normalizeShopSlug creates URL-safe, bounded slugs", () => {
  assert.equal(normalizeShopSlug("Kigali Home & Living"), "kigali-home-and-living");
  assert.equal(normalizeShopSlug("  Café  Déjà Vu!  "), "cafe-deja-vu");
  assert.equal(normalizeShopSlug("---Hello---World---"), "hello-world");
  assert.equal(normalizeShopSlug("A   B\tC\nD"), "a-b-c-d");
  assert.equal(normalizeShopSlug(""), "");

  const long = normalizeShopSlug("word ".repeat(25));
  assert.ok(long.length <= SHOP_SLUG_MAX);
  assert.ok(!long.endsWith("-"));
  assert.match(long, /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test("getShopSlugError accepts safe unique-format slugs", () => {
  for (const slug of ["kigali-home", "shop2", "abc", "a".repeat(SHOP_SLUG_MAX), "decor-2026"]) {
    assert.equal(getShopSlugError(slug), null, `${slug} should be valid`);
  }
});

test("getShopSlugError rejects unsafe, malformed and reserved slugs", () => {
  const invalid = [
    "",
    "ab",
    "A".repeat(SHOP_SLUG_MAX + 1),
    "Kigali-Home",
    " kigali-home",
    "kigali-home ",
    "kigali_home",
    "kigali--home",
    "-kigali",
    "kigali-",
    "kigali home",
    "kigali/home",
    "café",
    "kigali.home",
  ];

  for (const slug of invalid) {
    assert.ok(getShopSlugError(slug), `${JSON.stringify(slug)} must be rejected`);
  }

  for (const slug of ["shop", "admin", "seller", "checkout", "api", "onboarding", "search"]) {
    assert.ok(RESERVED_SHOP_SLUGS.includes(slug), `${slug} should be reserved`);
    assert.match(getShopSlugError(slug) ?? "", /reserved/i);
  }

  assert.equal(RESERVED_SHOP_SLUGS.includes("admins"), false);
  assert.equal(getShopSlugError("admins"), null);
});

test("isValidHttpsUrl only accepts credential-free HTTPS addresses", () => {
  assert.equal(isValidHttpsUrl("https://kigalihome.rw"), true);
  assert.equal(isValidHttpsUrl("https://www.shop.co.rw/catalogue?page=1"), true);

  for (const value of [
    "http://kigalihome.rw",
    "javascript:alert(1)",
    "ftp://example.com",
    "https://localhost",
    "https://user:pass@example.com",
    "https://user@example.com",
    "https://",
    "https://exa mple.com",
    "not a url",
  ]) {
    assert.equal(isValidHttpsUrl(value), false, `${JSON.stringify(value)} must fail`);
  }
});

test("shop asset URL pattern only accepts generated shop-assets uploads", () => {
  assert.equal(SHOP_ASSET_URL_PATTERN.test(LOGO_URL), true);
  assert.equal(SHOP_ASSET_URL_PATTERN.test(COVER_URL), true);
  assert.equal(
    SHOP_ASSET_URL_PATTERN.test(
      `https://abc.supabase.co/storage/v1/object/public/shop-assets/${PNG_ID}/logo-${LOGO_ID}.jpg`,
    ),
    true,
  );

  const rejected = [
    "https://evil.example/logo.png",
    "http://abcdefghijklmnop.supabase.co/storage/v1/object/public/shop-assets/" +
      `${PNG_ID}/logo-${LOGO_ID}.png`,
    `https://abcdefghijklmnop.supabase.co/storage/v1/object/public/avatars/${PNG_ID}/logo-${LOGO_ID}.png`,
    `https://abcdefghijklmnop.supabase.co/storage/v1/object/public/shop-assets/${PNG_ID}/avatar-${LOGO_ID}.png`,
    `https://abcdefghijklmnop.supabase.co/storage/v1/object/public/shop-assets/other/logo-${LOGO_ID}.png`,
    `https://abcdefghijklmnop.supabase.co/storage/v1/object/public/shop-assets/${PNG_ID}/logo-${LOGO_ID}.svg`,
    `https://abcdefghijklmnop.supabase.co/storage/v1/object/public/shop-assets/${PNG_ID}/nested/logo-${LOGO_ID}.png`,
    "javascript:alert(1)",
  ];

  for (const value of rejected) {
    assert.equal(SHOP_ASSET_URL_PATTERN.test(value), false, `${value} must be rejected`);
  }
});

test("shopFormSchema accepts a minimal private draft and normalises empty fields", () => {
  const parsed = shopFormSchema.safeParse(minimalDraft());
  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  assert.equal(parsed.data.slug, "kigali-home");
  assert.equal(parsed.data.country, "RW");
  assert.equal(parsed.data.brandColor, "forest");
  assert.equal(parsed.data.description, null);
  assert.equal(parsed.data.category, null);
  assert.equal(parsed.data.latitude, null);
  assert.equal(parsed.data.contactEmail, null);
  assert.equal(parsed.data.logoUrl, null);
  assert.equal(parsed.data.coverImageUrl, null);
});

test("shopFormSchema accepts a full storefront with coordinates and uploaded media", () => {
  const parsed = shopFormSchema.safeParse(
    completeShop({
      latitude: "-1.9441",
      longitude: "30.0619",
      contactEmail: "  HELLO@Kigalihome.RW ",
    }),
  );
  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  assert.equal(parsed.data.latitude, -1.9441);
  assert.equal(parsed.data.longitude, 30.0619);
  assert.equal(parsed.data.contactEmail, "hello@kigalihome.rw");
  assert.equal(parsed.data.logoUrl, LOGO_URL);
  assert.equal(parsed.data.coverImageUrl, COVER_URL);
});

test("shopFormSchema rejects invalid palette, category, URLs, coordinates and contact data", () => {
  const cases = [
    [{ brandColor: "purple" }, "brandColor"],
    [{ brandColor: "" }, "brandColor"],
    [{ country: "ZZ" }, "country"],
    [{ category: "toys" }, "category"],
    [{ slug: "Admin" }, "slug"],
    [{ name: "A" }, "name"],
    [{ name: "x".repeat(81) }, "name"],
    [{ name: "  " }, "name"],
    [{ description: "x".repeat(MAX_SHOP_DESCRIPTION + 1) }, "description"],
    [{ websiteUrl: "http://kigalihome.rw" }, "websiteUrl"],
    [{ websiteUrl: "javascript:alert(1)" }, "websiteUrl"],
    [{ contactEmail: "not-an-email" }, "contactEmail"],
    [{ contactPhone: "123" }, "contactPhone"],
    [{ contactWhatsapp: "abc" }, "contactWhatsapp"],
    [{ logoUrl: "https://evil.example/logo.png" }, "logoUrl"],
    [{ coverImageUrl: "data:image/svg+xml;base64,abc" }, "coverImageUrl"],
    [{ latitude: "1.94", longitude: "" }, "longitude"],
    [{ latitude: "", longitude: "30.06" }, "latitude"],
    [{ latitude: "91", longitude: "30" }, "latitude"],
    [{ latitude: "-1.9", longitude: "181" }, "longitude"],
    [{ latitude: "abc", longitude: "30" }, "latitude"],
    [{ openingHours: "x" }, "openingHours"],
    [{ addressLine: "x" }, "addressLine"],
  ];

  for (const [overrides, field] of cases) {
    const parsed = shopFormSchema.safeParse(minimalDraft(overrides));
    assert.equal(parsed.success, false, `${field} override should fail`);
    if (!parsed.success) {
      assert.ok(
        parsed.error.issues.some((issue) => issue.path[0] === field),
        `expected an error on ${field}, got ${JSON.stringify(parsed.error.issues)}`,
      );
    }
  }
});

test("shop schema strips unknown protected fields from form input", () => {
  const parsed = shopFormSchema.safeParse({
    ...minimalDraft(),
    id: "00000000-0000-0000-0000-000000000000",
    owner_id: "attacker",
    status: "active",
    ownerId: "attacker",
    submitted_at: "2026-01-01T00:00:00Z",
    reviewed_at: "2026-01-01T00:00:00Z",
  });

  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  assert.equal("status" in parsed.data, false);
  assert.equal("owner_id" in parsed.data, false);
  assert.equal("ownerId" in parsed.data, false);
  assert.equal("id" in parsed.data, false);
  assert.equal("submitted_at" in parsed.data, false);
  assert.equal("reviewed_at" in parsed.data, false);
});

test("shopSubmissionSchema requires a complete, customer-ready storefront", () => {
  const draft = shopSubmissionSchema.safeParse(minimalDraft());
  assert.equal(draft.success, false);
  if (!draft.success) {
    const fields = new Set(draft.error.issues.map((issue) => issue.path[0]));
    for (const field of [
      "description",
      "category",
      "addressLine",
      "city",
      "district",
      "contactEmail",
    ]) {
      assert.ok(fields.has(field), `submission should require ${field}`);
    }
  }

  assert.equal(shopSubmissionSchema.safeParse(completeShop()).success, true);

  assert.equal(
    shopSubmissionSchema.safeParse(
      completeShop({
        contactEmail: "",
        contactPhone: "",
      }),
    ).success,
    false,
    "at least one contact method is required",
  );

  assert.equal(
    shopSubmissionSchema.safeParse(
      completeShop({
        contactEmail: "",
        contactPhone: "+250 788 000 000",
      }),
    ).success,
    true,
    "a phone number alone satisfies the contact requirement",
  );

  assert.equal(
    shopSubmissionSchema.safeParse(completeShop({ description: "Too short" })).success,
    false,
  );
  assert.equal(
    shopSubmissionSchema.safeParse(
      completeShop({ description: "A".repeat(MIN_SHOP_DESCRIPTION_FOR_REVIEW) }),
    ).success,
    true,
  );
  assert.equal(
    shopSubmissionSchema.safeParse(completeShop({ addressLine: "abc" })).success,
    false,
  );
  assert.equal(
    shopSubmissionSchema.safeParse(completeShop({ category: "" })).success,
    false,
  );
});

test("shopValuesFromFormData reads only known shop fields", () => {
  const formData = new FormData();
  for (const [key, value] of Object.entries(minimalDraft({ name: "Demo Shop" }))) {
    formData.set(key, value);
  }
  formData.set("status", "active");
  formData.set("owner_id", "attacker");
  formData.set("intent", "submit");

  const values = shopValuesFromFormData(formData);

  assert.equal(values.name, "Demo Shop");
  assert.equal(values.slug, "kigali-home");
  assert.equal(values.country, "RW");
  assert.equal("status" in values, false);
  assert.equal("owner_id" in values, false);
  assert.equal("intent" in values, false);
  assert.equal(Object.keys(values).length, 19);
});

test("international shop country is preserved",()=>assert.equal(shopSubmissionSchema.parse(completeShop({country:"KE"})).country,"KE"));
