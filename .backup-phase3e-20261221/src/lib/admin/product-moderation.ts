import type { ProductStatus } from "@/types/domain";

export const PRODUCT_MODERATION_ACTIONS = {
  suspend: {
    label: "Suspend product",
    shortLabel: "Suspend",
    description: "Hide this product from public catalogue results, search and storefronts.",
    requiresNote: true,
    tone: "danger" as const,
    successMessage: "Product suspended and removed from public view.",
  },
  restore: {
    label: "Restore product",
    shortLabel: "Restore",
    description: "Return the product to its previous status. It will not become public if its shop is not eligible.",
    requiresNote: true,
    tone: "primary" as const,
    successMessage: "Product restored.",
  },
} as const;

export type ProductModerationAction = keyof typeof PRODUCT_MODERATION_ACTIONS;

export const PRODUCT_ACTIONS_BY_STATUS: Record<ProductStatus, readonly ProductModerationAction[]> = {
  draft: ["suspend"],
  published: ["suspend"],
  archived: ["suspend"],
  suspended: ["restore"],
};
