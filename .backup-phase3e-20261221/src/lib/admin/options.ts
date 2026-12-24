import type {
  SellerModerationAction,
  ShopModerationAction,
} from "@/lib/validation/moderation";
import {
  SELLER_ACTIONS_BY_STATUS,
  SELLER_MODERATION_ACTIONS,
  SHOP_ACTIONS_BY_STATUS,
  SHOP_MODERATION_ACTIONS,
} from "@/lib/validation/moderation";
import type { SellerStatus, ShopStatus } from "@/types/domain";

export interface ModerationActionOption {
  key: string;
  label: string;
  description: string;
  requiresNote: boolean;
  tone: "primary" | "secondary" | "danger";
}

function toOption<A extends string>(
  actions: Record<A, {
    label: string;
    description: string;
    requiresNote: boolean;
    tone: "primary" | "secondary" | "danger";
  }>,
  key: A,
): ModerationActionOption {
  const config = actions[key];
  return {
    key,
    label: config.label,
    description: config.description,
    requiresNote: config.requiresNote,
    tone: config.tone,
  };
}

/** Context-aware shop moderation actions for the current status. */
export function getShopActionOptions(status: ShopStatus): ModerationActionOption[] {
  return SHOP_ACTIONS_BY_STATUS[status].map((key: ShopModerationAction) =>
    toOption(SHOP_MODERATION_ACTIONS, key),
  );
}

/** Context-aware seller moderation actions for the current status. */
export function getSellerActionOptions(status: SellerStatus): ModerationActionOption[] {
  return SELLER_ACTIONS_BY_STATUS[status].map((key: SellerModerationAction) =>
    toOption(SELLER_MODERATION_ACTIONS, key),
  );
}
