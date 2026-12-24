import { countries, currencies } from "../markets.ts";
import { z } from "zod";

import type { MarketplaceCategorySlug } from "@/config/marketplace";

/**
 * Self-contained constants (no runtime app imports) so this module can be
 * imported directly by Node verification scripts. A unit test cross-checks
 * these against @/config/marketplace and @/config/shop-theme.
 */
export const SELLER_CATEGORY_SLUGS = [
  "electronics",
  "fashion",
  "beauty",
  "home",
  "food",
  "health",
  "baby",
  "sports",
  "other",
] as const;

export type SellerCategorySlug = (typeof SELLER_CATEGORY_SLUGS)[number];

export type SellerCategorySyncCheck =
  Exclude<MarketplaceCategorySlug, SellerCategorySlug> extends never
    ? true
    : never;

export const SELLER_BUSINESS_TYPES = [
  "sole_proprietor",
  "partnership",
  "limited_company",
  "cooperative",
  "informal",
] as const;

export type SellerBusinessType = (typeof SELLER_BUSINESS_TYPES)[number];

export const SELLER_OPERATING_STATUSES = [
  "starting",
  "operating",
  "seasonal",
] as const;

export type SellerOperatingStatus = (typeof SELLER_OPERATING_STATUSES)[number];

export const SELLER_SHOP_BRAND_COLORS = [
  "forest",
  "terracotta",
  "gold",
  "ocean",
  "plum",
  "rose",
  "sage",
  "ink",
] as const;

export type SellerShopBrandColor = (typeof SELLER_SHOP_BRAND_COLORS)[number];

export const SELLER_PROVINCES = [
  "Kigali City",
  "Northern Province",
  "Southern Province",
  "Eastern Province",
  "Western Province",
] as const;

export const SELLER_SHOP_SLUG_MIN = 3;
export const SELLER_SHOP_SLUG_MAX = 48;
export const SELLER_SHOP_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Uploads made through the onboarding storage action live in the same bucket. */
export const SELLER_ASSET_URL_PATTERN =
  /^https:\/\/[a-z0-9.-]+\.supabase\.co\/storage\/v1\/object\/public\/shop-assets\/(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|user_[A-Za-z0-9]{8,64})\/(?:(?:logo|cover)|(?:application-(?:profile|logo|cover)))-[0-9a-f-]{36}\.(?:png|jpg|webp)$/;

export function isValidHttpsUrl(value: string): boolean {
  if (!/^https:\/\/[^\s]+$/i.test(value)) return false;

  try {
    const parsed = new URL(value);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname.includes(".") &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

export function getSellerShopSlugError(value: string): string | null {
  if (!value) return "Choose a shop address.";
  if (value !== value.trim())
    return "Remove spaces at the start or end of the shop address.";
  if (value !== value.toLowerCase())
    return "Use lowercase letters for the shop address.";
  if (value.length < SELLER_SHOP_SLUG_MIN) {
    return `Use at least ${SELLER_SHOP_SLUG_MIN} characters for the shop address.`;
  }
  if (value.length > SELLER_SHOP_SLUG_MAX) {
    return `Use no more than ${SELLER_SHOP_SLUG_MAX} characters for the shop address.`;
  }
  if (!SELLER_SHOP_SLUG_PATTERN.test(value)) {
    return "Use lowercase letters, numbers and single hyphens only.";
  }
  return null;
}

function requiredText(min: number, max: number, label: string) {
  return z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be ${max} characters or fewer.`);
}

function optionalText(min: number, max: number, label: string) {
  return z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .refine(
      (value) => value === "" || value.length >= min,
      `${label} must be at least ${min} characters.`,
    )
    .transform((value) => (value === "" ? null : value));
}

function optionalCoordinate(min: number, max: number, label: string) {
  return z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" ||
        (Number.isFinite(Number(value)) &&
          Number(value) >= min &&
          Number(value) <= max),
      `${label} must be a number between ${min} and ${max}.`,
    )
    .transform((value) => (value === "" ? null : Number(value)));
}

const requiredEmail = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Enter an email address.")
  .max(254, "Email must be 254 characters or fewer.")
  .refine(
    (value) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value),
    "Enter a valid email address.",
  );

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email must be 254 characters or fewer.")
  .refine(
    (value) => value === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value),
    "Enter a valid email address.",
  )
  .transform((value) => (value === "" ? null : value));

const PHONE_PATTERN = /^[+0-9()\-\s]{7,24}$/;

const requiredPhone = z
  .string()
  .trim()
  .min(7, "Enter a phone number (7–24 digits).")
  .max(24, "Phone must be 24 characters or fewer.")
  .refine(
    (value) => PHONE_PATTERN.test(value),
    "Phone must be 7–24 digits; spaces, + and dashes are allowed.",
  );

const optionalPhone = z
  .string()
  .trim()
  .max(24, "Phone must be 24 characters or fewer.")
  .refine(
    (value) => value === "" || PHONE_PATTERN.test(value),
    "Phone must be 7–24 digits; spaces, + and dashes are allowed.",
  )
  .transform((value) => (value === "" ? null : value));

const requiredHttps = (label: string, optional: boolean) => {
  const base = z
    .string()
    .trim()
    .max(300, `${label} must be 300 characters or fewer.`)
    .refine(
      (value) => value === "" || isValidHttpsUrl(value),
      `${label} must start with https:// and be a valid web address.`,
    )
    .transform((value) => (value === "" ? null : value));

  return optional
    ? base
    : base.refine((value) => value !== null, `Enter a ${label.toLowerCase()}.`);
};

const optionalAsset = z
  .string()
  .trim()
  .max(500, "Image URL is too long.")
  .refine(
    (value) => value === "" || SELLER_ASSET_URL_PATTERN.test(value),
    "Upload this image through the form first.",
  )
  .transform((value) => (value === "" ? null : value));

function categoryField(required: boolean) {
  const base = z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" ||
        (SELLER_CATEGORY_SLUGS as readonly string[]).includes(value),
      "Choose a valid business category.",
    )
    .transform((value) =>
      value === "" ? null : (value as SellerCategorySlug),
    );

  return required
    ? base.refine((value) => value !== null, "Choose a business category.")
    : base;
}

function enumField<T extends readonly [string, ...string[]]>(
  values: T,
  message: string,
  required: boolean,
) {
  const base = z
    .string()
    .trim()
    .refine(
      (value) => value === "" || (values as readonly string[]).includes(value),
      message,
    )
    .transform((value) => (value === "" ? null : (value as T[number])));

  return required ? base.refine((value) => value !== null, message) : base;
}

const brandColorField = (required: boolean) => {
  const base = z
    .string()
    .trim()
    .transform((value) => (value === "" ? "forest" : value))
    .refine(
      (value) =>
        (SELLER_SHOP_BRAND_COLORS as readonly string[]).includes(value),
      "Choose a colour from the approved palette.",
    ) as unknown as z.ZodType<SellerShopBrandColor>;

  return required
    ? z
        .string()
        .trim()
        .refine(
          (value) =>
            (SELLER_SHOP_BRAND_COLORS as readonly string[]).includes(value),
          "Choose a colour from the approved palette.",
        )
        .transform((value) => value as SellerShopBrandColor)
    : base;
};

const slugField = (required: boolean) => {
  const base = z
    .string()
    .trim()
    .superRefine((value, context) => {
      if (value === "") return;
      const error = getSellerShopSlugError(value);
      if (error) context.addIssue({ code: "custom", message: error });
    })
    .transform((value) => (value === "" ? null : value));

  return required
    ? base.refine((value) => value !== null, "Choose a shop address.")
    : base;
};

const countryField = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value.toUpperCase() : "RW"))
  .refine((value) => countries.includes(value), "Choose a valid country.");

const termsAcceptedField = z
  .string()
  .trim()
  .toLowerCase()
  .refine(
    (value) => ["on", "true", "1"].includes(value),
    "Accept the seller terms and marketplace rules to submit your application.",
  )
  .transform(() => true as const);

const termsDraftField = z
  .string()
  .trim()
  .toLowerCase()
  .optional()
  .transform((value) => ["on", "true", "1"].includes(value ?? ""));

const coordinatePairRefinement = (
  data: { latitude: number | null; longitude: number | null },
  context: z.RefinementCtx,
) => {
  if ((data.latitude === null) !== (data.longitude === null)) {
    context.addIssue({
      code: "custom",
      path: [data.latitude === null ? "latitude" : "longitude"],
      message: "Add both latitude and longitude, or leave both blank.",
    });
  }
};

/**
 * Strict schema used when submitting or resubmitting an application for
 * review. Every required section must be complete and the terms accepted.
 */
export const sellerApplicationSchema = z
  .object({
    ownerFullName: requiredText(2, 120, "Full name"),
    profileImageUrl: optionalAsset,
    businessName: requiredText(2, 120, "Business name"),
    businessCategory: categoryField(true),
    businessDescription: z
      .string()
      .trim()
      .min(20, "Describe your business in at least 20 characters.")
      .max(1200, "Business description must be 1,200 characters or fewer."),
    businessEmail: requiredEmail,
    businessPhone: requiredPhone,
    businessType: enumField(
      SELLER_BUSINESS_TYPES,
      "Choose a valid business type.",
      true,
    ),
    websiteUrl: requiredHttps("Website", true),
    registrationInfo: optionalText(2, 160, "Registration details"),
    operatingStatus: enumField(
      SELLER_OPERATING_STATUSES,
      "Choose your current operating status.",
      true,
    ),
    businessAddress: requiredText(5, 300, "Business address"),
    addressDescription: requiredText(5, 300, "Address description"),
    province: requiredText(2, 80, "Province"),
    district: requiredText(2, 80, "District"),
    sector: requiredText(2, 80, "Sector"),
    city: requiredText(2, 80, "City"),
    country: countryField,
    preferredCurrency: z
      .string()
      .optional()
      .transform((v) => v ?? "")
      .transform((v) => v || "RWF")
      .refine((v) => currencies.includes(v), "Choose a supported currency."),
    latitude: optionalCoordinate(-90, 90, "Latitude"),
    longitude: optionalCoordinate(-180, 180, "Longitude"),
    shopName: requiredText(2, 80, "Shop name"),
    shopSlug: slugField(true),
    shopDescription: z
      .string()
      .trim()
      .min(20, "Describe your shop in at least 20 characters.")
      .max(2000, "Shop description must be 2,000 characters or fewer."),
    shopLogoUrl: optionalAsset,
    shopCoverUrl: optionalAsset,
    shopBrandColor: brandColorField(true),
    shopContactEmail: requiredEmail,
    shopContactPhone: requiredPhone,
    shopOpeningHours: optionalText(2, 200, "Opening hours"),
    termsAccepted: termsAcceptedField,
  })
  .superRefine(coordinatePairRefinement);

/**
 * Partial schema for saving a draft at any step. Every field that IS provided
 * must still satisfy the database constraints; empty optional fields become
 * null so drafts never enter the review queue until submitted.
 */
export const sellerDraftSchema = z
  .object({
    ownerFullName: optionalText(2, 120, "Full name"),
    profileImageUrl: optionalAsset,
    businessName: optionalText(2, 120, "Business name"),
    businessCategory: categoryField(false),
    businessDescription: optionalText(20, 1200, "Business description"),
    businessEmail: optionalEmail,
    businessPhone: optionalPhone,
    businessType: enumField(
      SELLER_BUSINESS_TYPES,
      "Choose a valid business type.",
      false,
    ),
    websiteUrl: requiredHttps("Website", true),
    registrationInfo: optionalText(2, 160, "Registration details"),
    operatingStatus: enumField(
      SELLER_OPERATING_STATUSES,
      "Choose your current operating status.",
      false,
    ),
    businessAddress: optionalText(5, 300, "Business address"),
    addressDescription: optionalText(5, 300, "Address description"),
    province: optionalText(2, 80, "Province"),
    district: optionalText(2, 80, "District"),
    sector: optionalText(2, 80, "Sector"),
    city: optionalText(2, 80, "City"),
    country: countryField,
    preferredCurrency: z
      .string()
      .optional()
      .transform((v) => v ?? "")
      .transform((v) => v || "RWF")
      .refine((v) => currencies.includes(v), "Choose a supported currency."),
    latitude: optionalCoordinate(-90, 90, "Latitude"),
    longitude: optionalCoordinate(-180, 180, "Longitude"),
    shopName: optionalText(2, 80, "Shop name"),
    shopSlug: slugField(false),
    shopDescription: optionalText(20, 2000, "Shop description"),
    shopLogoUrl: optionalAsset,
    shopCoverUrl: optionalAsset,
    shopBrandColor: brandColorField(false),
    shopContactEmail: optionalEmail,
    shopContactPhone: optionalPhone,
    shopOpeningHours: optionalText(2, 200, "Opening hours"),
    termsAccepted: termsDraftField,
  })
  .superRefine(coordinatePairRefinement);

export type SellerApplicationFormData = z.output<
  typeof sellerApplicationSchema
>;
export type SellerDraftFormData = z.output<typeof sellerDraftSchema>;
export type SellerApplicationFieldName = keyof z.input<
  typeof sellerApplicationSchema
>;

export const SELLER_FORM_FIELDS = [
  "ownerFullName",
  "profileImageUrl",
  "businessName",
  "businessCategory",
  "businessDescription",
  "businessEmail",
  "businessPhone",
  "businessType",
  "websiteUrl",
  "registrationInfo",
  "operatingStatus",
  "businessAddress",
  "addressDescription",
  "province",
  "district",
  "sector",
  "city",
  "country",
  "preferredCurrency",
  "latitude",
  "longitude",
  "shopName",
  "shopSlug",
  "shopDescription",
  "shopLogoUrl",
  "shopCoverUrl",
  "shopBrandColor",
  "shopContactEmail",
  "shopContactPhone",
  "shopOpeningHours",
  "termsAccepted",
] as const satisfies readonly SellerApplicationFieldName[];

export function sellerValuesFromFormData(
  formData: FormData,
): Record<SellerApplicationFieldName, string> {
  return Object.fromEntries(
    SELLER_FORM_FIELDS.map((field) => {
      const raw = formData.get(field);
      // Unchecked checkboxes are omitted from FormData; termsAccepted reads as "".
      return [field, typeof raw === "string" ? raw : ""];
    }),
  ) as Record<SellerApplicationFieldName, string>;
}
