import type { ModerationActionOption } from "@/components/admin/moderation-decision-panel";
import { PRODUCT_ACTIONS_BY_STATUS, PRODUCT_MODERATION_ACTIONS } from "@/lib/admin/product-moderation";
import type { ProductModerationAction } from "@/lib/admin/product-moderation";
import type { ProductStatus } from "@/types/domain";

export function getProductActionOptions(
  status: ProductStatus,
): readonly ModerationActionOption[] {
  return PRODUCT_ACTIONS_BY_STATUS[status].map((key: ProductModerationAction) => {
    const action = PRODUCT_MODERATION_ACTIONS[key];
    return {
      key,
      label: action.label,
      description: action.description,
      requiresNote: action.requiresNote,
      tone: action.tone,
    };
  });
}
