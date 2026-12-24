import {
  Baby,
  Dumbbell,
  HeartPulse,
  Shapes,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sofa,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

import {
  CATEGORY_SLUGS,
  getCategoryDefinition,
  MARKETPLACE_CATEGORY_DEFS,
  type CategoryTone,
  type MarketplaceCategorySlug,
} from "@/config/marketplace";

export type { CategoryTone, MarketplaceCategorySlug };
export { CATEGORY_SLUGS };

export interface MarketplaceCategory {
  slug: MarketplaceCategorySlug;
  name: string;
  description: string;
  icon: LucideIcon;
  tone: CategoryTone;
}

const CATEGORY_ICONS: Record<MarketplaceCategorySlug, LucideIcon> = {
  electronics: Smartphone,
  fashion: Shirt,
  beauty: Sparkles,
  home: Sofa,
  food: ShoppingBasket,
  health: HeartPulse,
  baby: Baby,
  sports: Dumbbell,
  other: Shapes,
};

/**
 * Marketplace taxonomy for navigation and discovery structure. These are
 * categories, not seller inventory or counts.
 */
export const marketplaceCategories: MarketplaceCategory[] =
  MARKETPLACE_CATEGORY_DEFS.map((category) => ({
    ...category,
    icon: CATEGORY_ICONS[category.slug],
  }));

export function getCategoryBySlug(slug: string | null | undefined) {
  if (!slug) return undefined;
  return marketplaceCategories.find((category) => category.slug === slug);
}

export { getCategoryDefinition };

export const categoryToneStyles: Record<
  CategoryTone,
  { iconWrap: string; tileHover: string }
> = {
  brand: {
    iconWrap: "bg-brand-100 text-brand-700",
    tileHover: "hover:border-brand-300",
  },
  accent: {
    iconWrap: "bg-accent-100 text-accent-700",
    tileHover: "hover:border-accent-300",
  },
  blue: {
    iconWrap: "bg-[#e6eef8] text-[#2b5f92]",
    tileHover: "hover:border-[#b9cee5]",
  },
  rose: {
    iconWrap: "bg-[#f9e8e7] text-[#a04a46]",
    tileHover: "hover:border-[#e7c1be]",
  },
  sage: {
    iconWrap: "bg-[#e9f0e6] text-[#4d7346]",
    tileHover: "hover:border-[#c2d4bb]",
  },
  gold: {
    iconWrap: "bg-[#f8eed5] text-[#8a641a]",
    tileHover: "hover:border-[#e5d3a4]",
  },
  lilac: {
    iconWrap: "bg-[#f0e9f7] text-[#725097]",
    tileHover: "hover:border-[#d3c2e5]",
  },
  sand: {
    iconWrap: "bg-[#f2ebe1] text-[#7c6245]",
    tileHover: "hover:border-[#d9cbb8]",
  },
};
