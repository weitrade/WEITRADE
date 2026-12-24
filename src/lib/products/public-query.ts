/**
 * Pure normalization helpers for public product discovery inputs.
 *
 * Kept free of Next.js/server-only dependencies so unit tests can import it.
 * Cross-check duplicated constants against `@/config/marketplace` and
 * `@/lib/validation/product` in unit tests.
 */

/**
 * Mirrors `PRODUCT_CATEGORY_SLUGS` from `@/lib/validation/product`. Duplicated so
 * this module stays import-free for Node unit tests and PGlite. Unit tests
 * cross-check this list against the canonical source.
 */
export const PUBLIC_PRODUCT_CATEGORY_SLUGS = [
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

export const PUBLIC_PRODUCT_SORTS = [
  "newest",
  "price_asc",
  "price_desc",
  "name",
] as const;

export type PublicProductSort = (typeof PUBLIC_PRODUCT_SORTS)[number];

export const PUBLIC_PRODUCT_PAGE_SIZE_DEFAULT = 12;
export const PUBLIC_PRODUCT_PAGE_SIZE_MAX = 48;
export const PUBLIC_PRODUCT_QUERY_MAX_LENGTH = 80;
export const PUBLIC_PRODUCT_SHOP_SLUG_MAX_LENGTH = 48;

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export interface PublicProductQueryInput {
  query?: string | string[] | null;
  category?: string | string[] | null;
  shop?: string | string[] | null;
  sort?: string | string[] | null;
  page?: string | string[] | number | null;
  pageSize?: string | string[] | number | null;
}

export interface PublicProductQuery {
  query: string;
  category: string | null;
  shop: string | null;
  sort: PublicProductSort;
  page: number;
  pageSize: number;
}

function firstValue(value: unknown): string {
  if (Array.isArray(value)) return firstValue(value[0]);
  if (value === null || value === undefined) return "";
  return String(value);
}

function sanitizeQuery(value: string): string {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, PUBLIC_PRODUCT_QUERY_MAX_LENGTH);
}

function normalizeCategory(value: string): string | null {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return null;
  return (PUBLIC_PRODUCT_CATEGORY_SLUGS as readonly string[]).includes(trimmed)
    ? trimmed
    : null;
}

function normalizeShop(value: string): string | null {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return null;
  if (trimmed.length > PUBLIC_PRODUCT_SHOP_SLUG_MAX_LENGTH) return null;
  if (!SLUG_PATTERN.test(trimmed)) return null;
  return trimmed;
}

function normalizeSort(value: string): PublicProductSort {
  const trimmed = value.trim().toLowerCase();
  return (PUBLIC_PRODUCT_SORTS as readonly string[]).includes(trimmed)
    ? (trimmed as PublicProductSort)
    : "newest";
}

function parsePositiveInteger(value: unknown, fallback: number): number {
  const raw = firstValue(value).trim();
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return parsed;
}

export function normalizePublicProductQuery(
  input: PublicProductQueryInput = {},
): PublicProductQuery {
  return {
    query: sanitizeQuery(firstValue(input.query)),
    category: normalizeCategory(firstValue(input.category)),
    shop: normalizeShop(firstValue(input.shop)),
    sort: normalizeSort(firstValue(input.sort)),
    page: parsePositiveInteger(input.page, 1),
    pageSize: Math.min(
      PUBLIC_PRODUCT_PAGE_SIZE_MAX,
      Math.max(1, parsePositiveInteger(input.pageSize, PUBLIC_PRODUCT_PAGE_SIZE_DEFAULT)),
    ),
  };
}

export function publicProductSortLabel(sort: PublicProductSort): string {
  switch (sort) {
    case "price_asc":
      return "Price: low to high";
    case "price_desc":
      return "Price: high to low";
    case "name":
      return "Name A–Z";
    default:
      return "Newest first";
  }
}
