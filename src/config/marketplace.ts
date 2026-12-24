/**
 * Pure marketplace catalogue metadata (no UI icon imports) shared by
 * navigation, validation and tests.
 */
export const CATEGORY_SLUGS = [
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

export type MarketplaceCategorySlug = (typeof CATEGORY_SLUGS)[number];

export type CategoryTone =
  | "brand"
  | "accent"
  | "blue"
  | "rose"
  | "sage"
  | "gold"
  | "lilac"
  | "sand";

export interface MarketplaceCategoryDefinition {
  slug: MarketplaceCategorySlug;
  name: string;
  description: string;
  tone: CategoryTone;
}

const CATEGORY_META: Record<
  MarketplaceCategorySlug,
  { name: string; description: string; tone: CategoryTone }
> = {
  electronics: {
    name: "Electronics",
    description: "Phones, audio, accessories and everyday tech.",
    tone: "blue",
  },
  fashion: {
    name: "Fashion & Style",
    description: "Clothing, shoes, bags and accessories.",
    tone: "rose",
  },
  beauty: {
    name: "Beauty & Care",
    description: "Skincare, haircare, fragrance and personal care.",
    tone: "accent",
  },
  home: {
    name: "Home & Living",
    description: "Furniture, decor, kitchen and household essentials.",
    tone: "sage",
  },
  food: {
    name: "Food & Grocery",
    description: "Pantry staples, fresh food, drinks and local favourites.",
    tone: "gold",
  },
  health: {
    name: "Health & Wellness",
    description: "Wellness essentials, fitness and personal health.",
    tone: "brand",
  },
  baby: {
    name: "Baby & Kids",
    description: "Clothing, toys, care and nursery needs.",
    tone: "lilac",
  },
  sports: {
    name: "Sports & Outdoors",
    description: "Sports gear, activewear and outdoor essentials.",
    tone: "sand",
  },
  other: {
    name: "Other",
    description: "Something else? Tell customers what you sell in your shop story.",
    tone: "sand",
  },
};

export const MARKETPLACE_CATEGORY_DEFS: readonly MarketplaceCategoryDefinition[] =
  CATEGORY_SLUGS.map((slug) => ({
    slug,
    ...CATEGORY_META[slug],
  }));

export function getCategoryDefinition(slug: string | null | undefined) {
  if (!slug) return undefined;
  return MARKETPLACE_CATEGORY_DEFS.find((category) => category.slug === slug);
}
