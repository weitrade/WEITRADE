import { z } from "zod";

/**
 * Phase 3A product validation.
 *
 * Runtime constants are local so Node unit tests can import this module
 * directly without path aliases. Unit tests cross-check the category list
 * against @/config/marketplace.
 */
export const PRODUCT_CATEGORY_SLUGS = [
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

export const PRODUCT_STATUSES = [
  "draft",
  "published",
  "archived",
  "suspended",
] as const;

export const PRODUCT_NAME_MIN = 2;
export const PRODUCT_NAME_MAX = 120;
export const PRODUCT_DESCRIPTION_MIN_FOR_PUBLISH = 20;
export const PRODUCT_DESCRIPTION_MAX = 4000;
export const PRODUCT_PRICE_RWF_MIN = 0;
export const PRODUCT_PRICE_RWF_MAX = 1_000_000_000;
export const PRODUCT_STOCK_MIN = 0;
export const PRODUCT_STOCK_MAX = 1_000_000_000;
export const PRODUCT_SKU_MAX = 64;
export const PRODUCT_ALT_TEXT_MAX = 200;
export const PRODUCT_SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

const integerString = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .refine(
      (value) => /^\d+$/.test(value),
      label === "Price"
        ? "Use a positive price or zero with the correct number of decimal places for this currency."
        : `${label} must be a whole number.`,
    )
    .transform((value) => Number(value))
    .refine(
      (value) => value >= min && value <= max,
      `${label} must be between ${min} and ${max.toLocaleString("en-US")}.`,
    );

const productBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(
      PRODUCT_NAME_MIN,
      `Product name must be at least ${PRODUCT_NAME_MIN} characters.`,
    )
    .max(
      PRODUCT_NAME_MAX,
      `Product name must be ${PRODUCT_NAME_MAX} characters or fewer.`,
    ),
  description: z
    .string()
    .trim()
    .max(
      PRODUCT_DESCRIPTION_MAX,
      `Description must be ${PRODUCT_DESCRIPTION_MAX.toLocaleString("en-US")} characters or fewer.`,
    )
    .transform((value) => (value === "" ? null : value)),
  category: z.enum(PRODUCT_CATEGORY_SLUGS, {
    message: "Choose a valid product category.",
  }),
  priceRwf: integerString(
    PRODUCT_PRICE_RWF_MIN,
    PRODUCT_PRICE_RWF_MAX,
    "Price",
  ),
  stockQuantity: integerString(
    PRODUCT_STOCK_MIN,
    PRODUCT_STOCK_MAX,
    "Stock quantity",
  ),
  sku: z
    .string()
    .trim()
    .max(PRODUCT_SKU_MAX, `SKU must be ${PRODUCT_SKU_MAX} characters or fewer.`)
    .refine(
      (value) => value === "" || PRODUCT_SKU_PATTERN.test(value),
      "SKU must start with a letter or number and use only letters, numbers, dots, dashes and underscores.",
    )
    .transform((value) => (value === "" ? null : value.toUpperCase())),
});

/** Drafts can be saved with incomplete description and a zero price. */
export const productFormSchema = productBaseSchema;

/** Publishing requires a complete customer-facing product. */
export const productPublicationSchema = productBaseSchema.superRefine(
  (data, context) => {
    if (
      !data.description ||
      data.description.length < PRODUCT_DESCRIPTION_MIN_FOR_PUBLISH
    ) {
      context.addIssue({
        code: "custom",
        path: ["description"],
        message: `Add a description of at least ${PRODUCT_DESCRIPTION_MIN_FOR_PUBLISH} characters before publishing.`,
      });
    }

    if (data.priceRwf <= 0) {
      context.addIssue({
        code: "custom",
        path: ["priceRwf"],
        message: "Set a price greater than zero before publishing.",
      });
    }
  },
);

export const productImageMetadataSchema = z.object({
  altText: z
    .string()
    .trim()
    .max(
      PRODUCT_ALT_TEXT_MAX,
      `Image description must be ${PRODUCT_ALT_TEXT_MAX} characters or fewer.`,
    )
    .transform((value) => (value === "" ? null : value)),
  position: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || /^\d+$/.test(value),
      "Position must be a whole number.",
    )
    .transform((value) => (value === "" ? 0 : Number(value)))
    .refine(
      (value) => value >= 0 && value <= 20,
      "Position must be between 0 and 20.",
    ),
});

export type ProductFormData = z.output<typeof productFormSchema>;
export type ProductPublicationData = z.output<typeof productPublicationSchema>;
export type ProductImageMetadata = z.output<typeof productImageMetadataSchema>;
export type ProductFieldName = keyof z.input<typeof productFormSchema>;

const PRODUCT_FORM_FIELDS = [
  "name",
  "description",
  "category",
  "priceRwf",
  "stockQuantity",
  "sku",
] as const satisfies readonly ProductFieldName[];

export function productValuesFromFormData(
  formData: FormData,
): Record<ProductFieldName, string> {
  return Object.fromEntries(
    PRODUCT_FORM_FIELDS.map((field) => [
      field,
      String(formData.get(field) ?? ""),
    ]),
  ) as Record<ProductFieldName, string>;
}
