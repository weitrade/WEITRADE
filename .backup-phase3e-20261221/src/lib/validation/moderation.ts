import type { SellerStatus, ShopStatus } from "@/types/domain";

export const MODERATION_NOTE_MAX = 500;
export const MODERATION_REASON_MIN = 5;

export const SHOP_MODERATION_ACTIONS = {
  approve: {
    label: "Approve shop",
    shortLabel: "Approve",
    description: "Mark this shop as approved. The seller can then activate it or an admin can make it live.",
    status: "approved",
    requiresNote: false,
    tone: "primary",
    successMessage: "Shop approved.",
  },
  activate: {
    label: "Activate shop",
    shortLabel: "Activate",
    description: "Make this shop live so customers can discover it at its public address.",
    status: "active",
    requiresNote: false,
    tone: "primary",
    successMessage: "Shop is now live and visible to customers.",
  },
  request_changes: {
    label: "Request changes",
    shortLabel: "Request changes",
    description: "Send the shop back to the seller with a clear reason. It stays private until resubmitted.",
    status: "changes_requested",
    requiresNote: true,
    tone: "secondary",
    successMessage: "Changes requested. The seller can now update and resubmit the shop.",
  },
  reject: {
    label: "Reject shop",
    shortLabel: "Reject",
    description: "Reject this shop with a reason. The seller can correct details and resubmit later.",
    status: "rejected",
    requiresNote: true,
    tone: "danger",
    successMessage: "Shop rejected. The reason has been shared with the seller.",
  },
  suspend: {
    label: "Suspend shop",
    shortLabel: "Suspend",
    description: "Hide this shop from the public and pause it while an issue is reviewed.",
    status: "suspended",
    requiresNote: true,
    tone: "danger",
    successMessage: "Shop suspended and removed from public view.",
  },
  close: {
    label: "Close shop",
    shortLabel: "Close",
    description: "Permanently close this shopfront. It will no longer be visible to customers.",
    status: "closed",
    requiresNote: false,
    tone: "secondary",
    successMessage: "Shop closed.",
  },
} as const satisfies Record<
  string,
  {
    label: string;
    shortLabel: string;
    description: string;
    status: ShopStatus;
    requiresNote: boolean;
    tone: "primary" | "secondary" | "danger";
    successMessage: string;
  }
>;

export type ShopModerationAction = keyof typeof SHOP_MODERATION_ACTIONS;

export const SELLER_MODERATION_ACTIONS = {
  approve: {
    label: "Approve seller",
    shortLabel: "Approve",
    description: "Approve this seller application. The seller role is granted automatically.",
    status: "approved",
    requiresNote: false,
    tone: "primary",
    successMessage: "Seller approved and seller access granted.",
  },
  request_changes: {
    label: "Request changes",
    shortLabel: "Request changes",
    description: "Send the application back with a reason. The applicant can update and resubmit.",
    status: "changes_requested",
    requiresNote: true,
    tone: "secondary",
    successMessage: "Changes requested. The applicant can read your reason and resubmit.",
  },
  reject: {
    label: "Reject application",
    shortLabel: "Reject",
    description: "Reject this application with a reason. The applicant can correct details and resubmit.",
    status: "rejected",
    requiresNote: true,
    tone: "danger",
    successMessage: "Application rejected. The applicant can read your reason and resubmit.",
  },
  suspend: {
    label: "Suspend seller",
    shortLabel: "Suspend",
    description: "Pause seller access. The seller role is removed while the account is suspended.",
    status: "suspended",
    requiresNote: true,
    tone: "danger",
    successMessage: "Seller suspended and seller access paused.",
  },
} as const satisfies Record<
  string,
  {
    label: string;
    shortLabel: string;
    description: string;
    status: SellerStatus;
    requiresNote: boolean;
    tone: "primary" | "secondary" | "danger";
    successMessage: string;
  }
>;

export type SellerModerationAction = keyof typeof SELLER_MODERATION_ACTIONS;

/** Context-aware actions offered for each shop status. */
export const SHOP_ACTIONS_BY_STATUS: Record<ShopStatus, readonly ShopModerationAction[]> = {
  draft: [],
  pending_review: ["approve", "request_changes", "reject"],
  approved: ["activate", "request_changes", "suspend", "close"],
  active: ["suspend", "close"],
  changes_requested: ["approve", "reject"],
  rejected: ["approve"],
  suspended: ["activate", "approve", "close"],
  closed: ["approve"],
};

/** Context-aware actions offered for each seller application status. */
export const SELLER_ACTIONS_BY_STATUS: Record<
  SellerStatus,
  readonly SellerModerationAction[]
> = {
  draft: [],
  pending: ["approve", "request_changes", "reject"],
  approved: ["suspend"],
  suspended: ["approve"],
  rejected: ["approve"],
  changes_requested: ["approve", "reject"],
};

export type ModerationInputResult<A extends string> =
  | { ok: true; action: A; note: string | null }
  | { ok: false; error: string };

/**
 * Validate an action key and note against an action table. Reasons are
 * required for rejection, change requests and suspensions.
 */
export function validateModerationInput<A extends string>(
  actionValue: string,
  noteValue: string,
  actions: Record<A, { requiresNote: boolean }>,
): ModerationInputResult<A> {
  if (!actionValue || !Object.hasOwn(actions, actionValue)) {
    return { ok: false, error: "Choose a moderation action." };
  }

  const action = actionValue as A;
  const note = noteValue.trim();

  if (note.length > MODERATION_NOTE_MAX) {
    return {
      ok: false,
      error: `Keep the note to ${MODERATION_NOTE_MAX} characters or fewer.`,
    };
  }

  if (actions[action].requiresNote && note.length < MODERATION_REASON_MIN) {
    return {
      ok: false,
      error: `Add a short reason (at least ${MODERATION_REASON_MIN} characters) so the seller knows what to do next.`,
    };
  }

  return { ok: true, action, note: note === "" ? null : note };
}
