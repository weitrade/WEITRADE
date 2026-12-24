import assert from "node:assert/strict";
import test from "node:test";

import { CATEGORY_SLUGS } from "../../src/config/marketplace.ts";
import { BRAND_COLOR_IDS } from "../../src/config/shop-theme.ts";
import { SHOP_BRAND_COLORS } from "../../src/lib/validation/shop.ts";
import {
  SELLER_CATEGORY_SLUGS,
  SELLER_FORM_FIELDS,
  getSellerShopSlugError,
  isValidHttpsUrl as sellerIsValidHttpsUrl,
  sellerApplicationSchema,
  sellerDraftSchema,
  sellerValuesFromFormData,
} from "../../src/lib/validation/seller.ts";

function validApplication(overrides = {}) {
  return {
    ownerFullName: "Aline Uwase",
    profileImageUrl: "",
    businessName: "Aline's Kitchen",
    businessCategory: "food",
    businessDescription:
      "Freshly prepared Rwandan meals, snacks and catering for events across Kigali.",
    businessEmail: "Orders@AlinesKitchen.rw",
    businessPhone: "+250 788 000 000",
    businessType: "sole_proprietor",
    websiteUrl: "",
    registrationInfo: "",
    operatingStatus: "operating",
    businessAddress: "KG 11 Ave, Kimihurura",
    addressDescription: "Opposite the main roundabout, ground floor unit 3.",
    province: "Kigali City",
    district: "Gasabo",
    sector: "Kimihurura",
    city: "Kigali",
    country: "RW",
    latitude: "",
    longitude: "",
    shopName: "Aline's Kitchen",
    shopSlug: "alines-kitchen",
    shopDescription:
      "Freshly made meals and local catering prepared daily in Kimihurura, Kigali.",
    shopLogoUrl: "",
    shopCoverUrl: "",
    shopBrandColor: "forest",
    shopContactEmail: "Shop@AlinesKitchen.rw",
    shopContactPhone: "+250 788 000 001",
    shopOpeningHours: "Mon-Sat 08:00-20:00",
    termsAccepted: "on",
    ...overrides,
  };
}

test("validation category lists stay aligned across modules", () => {
  assert.deepEqual([...SELLER_CATEGORY_SLUGS], [...CATEGORY_SLUGS]);
  assert.deepEqual([...SHOP_BRAND_COLORS], [...BRAND_COLOR_IDS]);
});

test("sellerApplicationSchema accepts a complete 5-step application and normalises fields", () => {
  const parsed = sellerApplicationSchema.safeParse(
    validApplication({
      latitude: "-1.9536",
      longitude: "30.0606",
      websiteUrl: "https://alineskitchen.rw",
    }),
  );
  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  assert.equal(parsed.data.ownerFullName, "Aline Uwase");
  assert.equal(parsed.data.businessEmail, "orders@alineskitchen.rw");
  assert.equal(parsed.data.shopContactEmail, "shop@alineskitchen.rw");
  assert.equal(parsed.data.country, "RW");
  assert.equal(parsed.data.latitude, -1.9536);
  assert.equal(parsed.data.longitude, 30.0606);
  assert.equal(parsed.data.websiteUrl, "https://alineskitchen.rw");
  assert.equal(parsed.data.termsAccepted, true);
});

test("sellerDraftSchema allows partial progress for draft saving and resuming", () => {
  const draft = sellerDraftSchema.safeParse({
    ...Object.fromEntries(SELLER_FORM_FIELDS.map((field) => [field, ""])),
    ownerFullName: "Aline Uwase",
    businessName: "Aline's Kitchen",
  });
  assert.equal(draft.success, true);
  if (!draft.success) return;
  assert.equal(draft.data.ownerFullName, "Aline Uwase");
  assert.equal(draft.data.businessCategory, null);
  assert.equal(draft.data.shopSlug, null);
  assert.equal(draft.data.shopBrandColor, "forest");
  assert.equal(draft.data.country, "RW");
  assert.equal(draft.data.termsAccepted, false);
});

test("sellerApplicationSchema transforms blank optional fields to null", () => {
  const parsed = sellerApplicationSchema.safeParse(
    validApplication({ websiteUrl: "   ", registrationInfo: "   ", shopOpeningHours: "  " }),
  );
  assert.equal(parsed.success, true);
  if (!parsed.success) return;
  assert.equal(parsed.data.websiteUrl, null);
  assert.equal(parsed.data.registrationInfo, null);
  assert.equal(parsed.data.shopOpeningHours, null);
  assert.equal(parsed.data.latitude, null);
  assert.equal(parsed.data.longitude, null);
});

test("seller application requires identity, business, location, shop and terms", () => {
  const missingFields = [
    ["ownerFullName", ""],
    ["ownerFullName", "A"],
    ["businessName", ""],
    ["businessName", "x"],
    ["businessCategory", ""],
    ["businessCategory", "toys"],
    ["businessDescription", "Too short"],
    ["businessDescription", "x".repeat(1201)],
    ["businessEmail", ""],
    ["businessEmail", "not-an-email"],
    ["businessPhone", ""],
    ["businessPhone", "123"],
    ["businessType", ""],
    ["businessType", "invalid_type"],
    ["operatingStatus", ""],
    ["operatingStatus", "closed"],
    ["businessAddress", "abc"],
    ["addressDescription", ""],
    ["province", ""],
    ["district", "x"],
    ["sector", ""],
    ["city", ""],
    ["country", "ZZ"],
    ["shopName", ""],
    ["shopSlug", ""],
    ["shopSlug", "Bad Slug!"],
    ["shopDescription", "Too short"],
    ["shopContactEmail", "bad-email"],
    ["shopContactPhone", "12"],
    ["shopBrandColor", "neon"],
    ["termsAccepted", ""],
    ["websiteUrl", "http://alineskitchen.rw"],
    ["websiteUrl", "javascript:alert(1)"],
    ["websiteUrl", "https://user:pass@example.com"],
    ["latitude", "91"],
    ["longitude", "-181"],
    ["latitude", "north"],
  ];

  for (const [field, value] of missingFields) {
    const parsed = sellerApplicationSchema.safeParse(validApplication({ [field]: value }));
    assert.equal(parsed.success, false, `${field}=${JSON.stringify(value)} must fail`);
    if (!parsed.success) {
      assert.ok(
        parsed.error.issues.some((issue) => issue.path[0] === field),
        `expected an issue on ${field}`,
      );
    }
  }

  const latitudeOnly = sellerApplicationSchema.safeParse(
    validApplication({ latitude: "1.9" }),
  );
  assert.equal(latitudeOnly.success, false);
  if (!latitudeOnly.success) {
    assert.ok(latitudeOnly.error.issues.some((issue) => issue.path[0] === "longitude"));
  }

  const longitudeOnly = sellerApplicationSchema.safeParse(
    validApplication({ longitude: "30.1" }),
  );
  assert.equal(longitudeOnly.success, false);
  if (!longitudeOnly.success) {
    assert.ok(longitudeOnly.error.issues.some((issue) => issue.path[0] === "latitude"));
  }
});

test("seller application accepts the minimum valid boundary values", () => {
  const parsed = sellerApplicationSchema.safeParse(
    validApplication({
      ownerFullName: "Al",
      businessName: "AB",
      businessDescription: "A".repeat(20),
      businessPhone: "1234567",
      businessAddress: "Kigali",
      addressDescription: "Near1",
      province: "KN",
      district: "GN",
      sector: "KM",
      city: "KG",
      shopName: "AB",
      shopSlug: "abc",
      shopDescription: "B".repeat(20),
      shopContactPhone: "1234567",
      latitude: "90",
      longitude: "-180",
      websiteUrl: "https://a.co",
    }),
  );
  assert.equal(parsed.success, true);
  if (!parsed.success) return;
  assert.equal(parsed.data.latitude, 90);
  assert.equal(parsed.data.longitude, -180);
  assert.equal(parsed.data.websiteUrl, "https://a.co");
});

test("seller schema strips protected status, owner and role fields", () => {
  const parsed = sellerApplicationSchema.safeParse({
    ...validApplication(),
    seller_status: "approved",
    status: "approved",
    user_id: "attacker",
    owner_id: "attacker",
    role: "admin",
    reviewed_at: "2026-01-01T00:00:00Z",
  });

  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  for (const key of [
    "seller_status",
    "status",
    "user_id",
    "owner_id",
    "role",
    "reviewed_at",
  ]) {
    assert.equal(key in parsed.data, false, `${key} must not survive validation`);
  }
});

test("sellerValuesFromFormData reads only known seller fields", () => {
  const formData = new FormData();
  for (const [key, value] of Object.entries(validApplication())) {
    formData.set(key, value);
  }
  formData.set("seller_status", "approved");
  formData.set("role", "admin");
  formData.set("intent", "resubmit");

  const values = sellerValuesFromFormData(formData);

  assert.equal(values.ownerFullName, "Aline Uwase");
  assert.equal(values.businessCategory, "food");
  assert.equal(values.country, "RW");
  assert.equal("seller_status" in values, false);
  assert.equal("role" in values, false);
  assert.equal("intent" in values, false);
  assert.equal(Object.keys(values).length, SELLER_FORM_FIELDS.length);
});

test("seller shop slug helper reports clear, safe errors", () => {
  assert.equal(getSellerShopSlugError("alines-kitchen"), null);
  assert.equal(getSellerShopSlugError("ab"), "Use at least 3 characters for the shop address.");
  assert.equal(getSellerShopSlugError("Bad Slug"), "Use lowercase letters for the shop address.");
  assert.match(getSellerShopSlugError("alines__kitchen"), /lowercase letters, numbers/i);
  assert.equal(getSellerShopSlugError("a".repeat(49)), "Use no more than 48 characters for the shop address.");
});

test("seller HTTPS URL helper matches the shop helper rules", () => {
  assert.equal(sellerIsValidHttpsUrl("https://alineskitchen.rw"), true);

  for (const value of [
    "http://alineskitchen.rw",
    "https://localhost",
    "https://user:pass@example.com",
    "javascript:alert(1)",
    "",
  ]) {
    assert.equal(sellerIsValidHttpsUrl(value), false, `${JSON.stringify(value)} must fail`);
  }
});

test("seller markets accept international locations and validate preferred currency",()=>{
 const input=validApplication({country:"KE",province:"Nairobi",preferredCurrency:"KES"});
 assert.equal(sellerApplicationSchema.parse(input).country,"KE");
 assert.equal(sellerApplicationSchema.parse(input).preferredCurrency,"KES");
 assert.equal(sellerApplicationSchema.safeParse({...input,preferredCurrency:"XYZ"}).success,false);
});
