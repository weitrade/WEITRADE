import { countries } from "../markets.ts";
import { z } from "zod";

import type { BrandColor } from "@/config/shop-theme";

/**
 * Runtime constants are kept local so this module can be imported directly by
 * Node verification scripts (the app cross-checks them against @/config in a
 * unit test and type-level check).
 */
export const SHOP_FONT_FAMILIES = [
  "manrope",
  "dm-sans",
  "inter",
  "playfair",
] as const;

export type ShopFontFamily = (typeof SHOP_FONT_FAMILIES)[number];

export const SHOP_BRAND_COLORS = [
  "forest",
  "terracotta",
  "gold",
  "ocean",
  "plum",
  "rose",
  "sage",
  "ink",
] as const;

export type ShopBrandColor = (typeof SHOP_BRAND_COLORS)[number];

// Compile-time guard: every palette colour must be listed above.
export type ShopBrandColorSyncCheck =
  Exclude<BrandColor, ShopBrandColor> extends never ? true : never;

export const SHOP_CATEGORY_SLUGS = [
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

export const SHOP_SLUG_MIN = 3;
export const SHOP_SLUG_MAX = 48;
export const SHOP_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Words that cannot be used as a public /shop/[slug] address. */
export const RESERVED_SHOP_SLUGS = [
  "shop",
  "shops",
  "store",
  "storefront",
  "admin",
  "administrator",
  "api",
  "auth",
  "login",
  "logout",
  "register",
  "signup",
  "seller",
  "sellers",
  "customer",
  "customers",
  "onboarding",
  "search",
  "categories",
  "category",
  "cart",
  "checkout",
  "products",
  "product",
  "orders",
  "order",
  "settings",
  "dashboard",
  "forbidden",
  "new",
  "edit",
  "preview",
  "about",
  "contact",
  "help",
  "support",
  "terms",
  "privacy",
  "www",
  "app",
  "static",
  "assets",
  "public",
  "weitrade",
  "marketplace",
] as const;

const RESERVED_SLUG_SET = new Set<string>(RESERVED_SHOP_SLUGS);

export const MAX_SHOP_DESCRIPTION = 2000;
export const MIN_SHOP_DESCRIPTION_FOR_REVIEW = 20;

/**
 * Turn free text into a URL-safe shop slug: lowercase, no accents, single
 * hyphens, trimmed to the maximum length. Used by the form while typing and
 * "Use my shop name" suggestions; the strict validator below remains the
 * authority on the server.
 */
export function normalizeShopSlug(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+/, "")
    .slice(0, SHOP_SLUG_MAX)
    .replace(/-+$/, "");
}

export function getShopSlugError(value: string): string | null {
  if (!value) return "Choose a shop address.";
  if (value !== value.trim())
    return "Remove spaces at the start or end of the shop address.";
  if (value !== value.toLowerCase())
    return "Use lowercase letters for the shop address.";
  if (value.length < SHOP_SLUG_MIN) {
    return `Use at least ${SHOP_SLUG_MIN} characters for the shop address.`;
  }
  if (value.length > SHOP_SLUG_MAX) {
    return `Use no more than ${SHOP_SLUG_MAX} characters for the shop address.`;
  }
  if (!SHOP_SLUG_PATTERN.test(value)) {
    return "Use lowercase letters, numbers and single hyphens only.";
  }
  if (RESERVED_SLUG_SET.has(value)) {
    return "That shop address is reserved. Choose another.";
  }
  return null;
}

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

/**
 * Shop media must be uploaded through Weitrade's own media library: the
 * Supabase `shop-assets` bucket, in the uploader's folder, with a generated
 * name. External image URLs are never accepted for storefront branding.
 */
export const SHOP_ASSET_URL_PATTERN =
  /^https:\/\/[a-z0-9.-]+\.supabase\.co\/storage\/v1\/object\/public\/shop-assets\/(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|user_[A-Za-z0-9]{8,64})\/(logo|cover)-[0-9a-f-]{36}\.(png|jpg|webp)$/;

function requiredText(min: number, max: number, label: string) {
  return z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be ${max} characters or fewer.`);
}

function optionalBounded(min: number, max: number, label: string) {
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

function optionalPhone(label: string) {
  return z
    .string()
    .trim()
    .max(24, `${label} must be 24 characters or fewer.`)
    .refine(
      (value) => value === "" || /^[+0-9()\-\s]{7,24}$/.test(value),
      `${label} must be 7–24 digits; spaces, + and dashes are allowed.`,
    )
    .transform((value) => (value === "" ? null : value));
}

function optionalHttpsUrl(label: string, max = 300) {
  return z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .refine(
      (value) => value === "" || isValidHttpsUrl(value),
      `${label} must start with https:// and be a valid web address.`,
    )
    .transform((value) => (value === "" ? null : value));
}

function optionalAssetUrl(label: string) {
  return z
    .string()
    .trim()
    .max(500, `${label} URL is too long.`)
    .refine(
      (value) => value === "" || SHOP_ASSET_URL_PATTERN.test(value),
      `${label} must be uploaded to your Weitrade shop media library.`,
    )
    .transform((value) => (value === "" ? null : value));
}

const shopBaseSchema = z
  .object({
    name: requiredText(2, 80, "Shop name"),
    slug: z
      .string()
      .trim()
      .superRefine((value, context) => {
        const error = getShopSlugError(value);
        if (error) {
          context.addIssue({ code: "custom", message: error });
        }
      }),
    description: z
      .string()
      .trim()
      .max(
        MAX_SHOP_DESCRIPTION,
        `Description must be ${MAX_SHOP_DESCRIPTION.toLocaleString("en-US")} characters or fewer.`,
      )
      .transform((value) => (value === "" ? null : value)),
    category: z
      .string()
      .trim()
      .refine(
        (value) =>
          value === "" ||
          (SHOP_CATEGORY_SLUGS as readonly string[]).includes(value),
        "Choose a valid shop category.",
      )
      .transform((value) => (value === "" ? null : value)),
    brandColor: z.enum(SHOP_BRAND_COLORS, {
      message: "Choose a colour from the approved palette.",
    }),
    fontFamily: z.enum(SHOP_FONT_FAMILIES, {
      message: "Choose a font from the approved list.",
    }),
    openingHours: optionalBounded(2, 200, "Opening hours"),
    addressLine: optionalBounded(2, 200, "Address"),
    city: optionalBounded(2, 80, "City"),
    district: optionalBounded(2, 80, "District"),
    country: z
      .string()
      .trim()
      .refine((value) => countries.includes(value), "Choose a valid country."),
    latitude: optionalCoordinate(-90, 90, "Latitude"),
    longitude: optionalCoordinate(-180, 180, "Longitude"),
    contactEmail: optionalEmail,
    contactPhone: optionalPhone("Phone number"),
    contactWhatsapp: optionalPhone("WhatsApp number"),
    websiteUrl: optionalHttpsUrl("Website"),
    logoUrl: optionalAssetUrl("Logo"),
    coverImageUrl: optionalAssetUrl("Cover image"),
  })
  .superRefine((data, context) => {
    if ((data.latitude === null) !== (data.longitude === null)) {
      context.addIssue({
        code: "custom",
        path: [data.latitude === null ? "latitude" : "longitude"],
        message: "Add both latitude and longitude, or leave both blank.",
      });
    }
  });

/**
 * Drafts may be saved with only a name and a valid, available slug. Every
 * field that IS provided must still satisfy the database constraints.
 */
export const shopFormSchema = shopBaseSchema;

/** Submitting for review requires a complete, customer-ready storefront. */
export const shopSubmissionSchema = shopFormSchema.superRefine(
  (data, context) => {
    if (
      !data.description ||
      data.description.length < MIN_SHOP_DESCRIPTION_FOR_REVIEW
    ) {
      context.addIssue({
        code: "custom",
        path: ["description"],
        message: `Describe your shop in at least ${MIN_SHOP_DESCRIPTION_FOR_REVIEW} characters before submitting for review.`,
      });
    }

    if (!data.category) {
      context.addIssue({
        code: "custom",
        path: ["category"],
        message: "Choose a category before submitting for review.",
      });
    }

    if (!data.addressLine || data.addressLine.length < 5) {
      context.addIssue({
        code: "custom",
        path: ["addressLine"],
        message: "Add a street or area address (at least 5 characters).",
      });
    }

    if (!data.city) {
      context.addIssue({
        code: "custom",
        path: ["city"],
        message: "Add the city or town for your shop.",
      });
    }

    if (!data.district) {
      context.addIssue({
        code: "custom",
        path: ["district"],
        message: "Add the district for your shop.",
      });
    }

    if (!data.contactEmail && !data.contactPhone) {
      context.addIssue({
        code: "custom",
        path: ["contactEmail"],
        message:
          "Add an email address or phone number so customers can reach the shop.",
      });
    }
  },
);

export type ShopFormData = z.output<typeof shopSubmissionSchema>;
export type ShopFieldName = keyof z.input<typeof shopFormSchema>;

const SHOP_FORM_FIELDS = [
  "name",
  "slug",
  "description",
  "category",
  "brandColor",
  "fontFamily",
  "openingHours",
  "addressLine",
  "city",
  "district",
  "country",

  "latitude",
  "longitude",
  "contactEmail",
  "contactPhone",
  "contactWhatsapp",
  "websiteUrl",
  "logoUrl",
  "coverImageUrl",
] as const satisfies readonly ShopFieldName[];

export function shopValuesFromFormData(
  formData: FormData,
): Record<ShopFieldName, string> {
  return Object.fromEntries(
    SHOP_FORM_FIELDS.map((field) => [field, String(formData.get(field) ?? "")]),
  ) as Record<ShopFieldName, string>;
}
