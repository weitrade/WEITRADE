"use server";

import { revalidatePath } from "next/cache";

import { getAccountSecurity } from "@/lib/auth/mfa-server";
import { getAuthContext } from "@/lib/auth/session";
import type { ModerationFormState } from "@/lib/forms/state";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { SellerStatus, ShopStatus } from "@/types/domain";
import {
  SELLER_ACTIONS_BY_STATUS,
  SELLER_MODERATION_ACTIONS,
  SHOP_ACTIONS_BY_STATUS,
  SHOP_MODERATION_ACTIONS,
  validateModerationInput,
  type SellerModerationAction,
  type ShopModerationAction,
} from "@/lib/validation/moderation";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NOT_CONNECTED_MESSAGE =
  "Moderation is temporarily unavailable. Please try again shortly.";

const MFA_REQUIRED_MESSAGE =
  "Verify a two-factor authenticator code in Security & MFA before applying moderation decisions.";

const STEP_UP_REQUIRED_MESSAGE =
  "This high-risk action requires a recently confirmed authenticator code (within the last 15 minutes). Confirm a fresh code in Security & MFA and try again.";

const HIGH_RISK_SHOP_ACTIONS = new Set<ShopModerationAction>(["reject", "suspend", "close"]);
const HIGH_RISK_SELLER_ACTIONS = new Set<SellerModerationAction>(["reject", "suspend"]);

function translateModerationError(error: { code?: string; message?: string }): string {
  const message = error.message?.toLowerCase() ?? "";

  if (message.includes("multi-factor") || message.includes("aal2")) {
    return MFA_REQUIRED_MESSAGE;
  }

  if (message.includes("only administrators")) {
    return "Only administrators can moderate sellers and shops.";
  }

  if (message.includes("reason is required")) {
    return "Add a short reason so the seller knows what to do next.";
  }

  if (message.includes("not found") || error.code === "P0002") {
    return "That record no longer exists. Refresh the page.";
  }

  if (
    error.code === "42501" ||
    message.includes("permission denied") ||
    message.includes("row-level security")
  ) {
    return "Your account is not allowed to perform this moderation action.";
  }

  return "We could not apply that moderation decision right now. Try again shortly.";
}

/**
 * Apply an administrator shop status decision through the audited,
 * admin-only SECURITY DEFINER function. The action key is validated against
 * the context-aware transition table before the RPC runs.
 */
export async function moderateShopAction(
  _previousState: ModerationFormState,
  formData: FormData,
): Promise<ModerationFormState> {
  const shopId = String(formData.get("targetId") ?? "");
  const rawAction = String(formData.get("action") ?? "");
  const rawNote = String(formData.get("note") ?? "");

  if (!UUID_PATTERN.test(shopId)) {
    return { status: "error", message: "We could not identify that shop. Refresh the page." };
  }

  const validation = validateModerationInput<ShopModerationAction>(
    rawAction,
    rawNote,
    SHOP_MODERATION_ACTIONS,
  );

  const isKnownShopAction = Object.hasOwn(SHOP_MODERATION_ACTIONS, rawAction);

  if (!validation.ok) {
    return {
      status: "error",
      message: isKnownShopAction
        ? "Check the moderation note and try again."
        : "Choose a moderation action.",
      fieldErrors: isKnownShopAction
        ? { note: validation.error }
        : { action: validation.error },
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONNECTED_MESSAGE };
  }

  const auth = await getAuthContext();

  if (!auth) {
    return { status: "error", message: "Your session has expired. Sign in again." };
  }

  if (!auth.isAdmin) {
    return { status: "error", message: "Only administrators can moderate shops." };
  }

  const security = await getAccountSecurity();
  if (!security.security.isAal2) {
    return { status: "error", message: MFA_REQUIRED_MESSAGE };
  }

  if (HIGH_RISK_SHOP_ACTIONS.has(validation.action) && !security.security.recentAal2) {
    return { status: "error", message: STEP_UP_REQUIRED_MESSAGE };
  }

  const actionConfig = SHOP_MODERATION_ACTIONS[validation.action];

  try {
    const supabase = await createClient();
    const { data: shopRows, error: shopError } = await supabase
      .from("shops")
      .select("id, slug, status")
      .eq("id", shopId)
      .limit(1)
      .returns<{ id: string; slug: string; status: ShopStatus }[]>();

    if (shopError) {
      console.error("Unable to load shop before moderation.", shopError);
      return {
        status: "error",
        message: "We could not load that shop right now. Try again shortly.",
      };
    }

    const shop = shopRows?.[0];

    if (!shop) {
      return { status: "error", message: "That shop no longer exists. Refresh the page." };
    }

    if (!SHOP_ACTIONS_BY_STATUS[shop.status].includes(validation.action)) {
      return {
        status: "error",
        message: `"${actionConfig.shortLabel}" is not available while this shop is in its current status. Refresh the page to see the latest options.`,
      };
    }

    const { data: updated, error: rpcError } = await supabase.rpc(
      "admin_set_shop_status",
      {
        p_shop_id: shop.id,
        p_status: actionConfig.status,
        p_note: validation.note,
      },
    );

    if (rpcError || !updated) {
      console.error("Shop moderation RPC failed.", rpcError);
      return {
        status: "error",
        message: rpcError
          ? translateModerationError(rpcError)
          : "We could not apply that moderation decision right now. Try again shortly.",
      };
    }

    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/shops");
    revalidatePath(`/admin/shops/${shop.id}`);
    revalidatePath("/seller/dashboard");
    revalidatePath("/seller/shops");
    revalidatePath(`/seller/shops/${shop.id}/edit`);
    revalidatePath(`/seller/shops/${shop.id}/preview`);
    revalidatePath("/");
    revalidatePath(`/shop/${shop.slug}`);

    return { status: "success", message: actionConfig.successMessage };
  } catch (error) {
    console.error("Unexpected shop moderation failure.", error);
    return {
      status: "error",
      message: "We could not apply that moderation decision right now. Try again shortly.",
    };
  }
}

/**
 * Apply an administrator seller application decision through the audited
 * admin-only RPC. The database trigger syncs the seller role; the client
 * never writes roles or status columns directly.
 */
export async function moderateSellerAction(
  _previousState: ModerationFormState,
  formData: FormData,
): Promise<ModerationFormState> {
  const sellerId = String(formData.get("targetId") ?? "");
  const rawAction = String(formData.get("action") ?? "");
  const rawNote = String(formData.get("note") ?? "");

  if (!UUID_PATTERN.test(sellerId)) {
    return {
      status: "error",
      message: "We could not identify that seller application. Refresh the page.",
    };
  }

  const validation = validateModerationInput<SellerModerationAction>(
    rawAction,
    rawNote,
    SELLER_MODERATION_ACTIONS,
  );

  const isKnownSellerAction = Object.hasOwn(SELLER_MODERATION_ACTIONS, rawAction);

  if (!validation.ok) {
    return {
      status: "error",
      message: isKnownSellerAction
        ? "Check the moderation note and try again."
        : "Choose a moderation action.",
      fieldErrors: isKnownSellerAction
        ? { note: validation.error }
        : { action: validation.error },
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONNECTED_MESSAGE };
  }

  const auth = await getAuthContext();

  if (!auth) {
    return { status: "error", message: "Your session has expired. Sign in again." };
  }

  if (!auth.isAdmin) {
    return { status: "error", message: "Only administrators can moderate sellers." };
  }

  const security = await getAccountSecurity();
  if (!security.security.isAal2) {
    return { status: "error", message: MFA_REQUIRED_MESSAGE };
  }

  if (HIGH_RISK_SELLER_ACTIONS.has(validation.action) && !security.security.recentAal2) {
    return { status: "error", message: STEP_UP_REQUIRED_MESSAGE };
  }

  const actionConfig = SELLER_MODERATION_ACTIONS[validation.action];

  try {
    const supabase = await createClient();
    const { data: sellerRows, error: sellerError } = await supabase
      .from("seller_profiles")
      .select("id, seller_status")
      .eq("id", sellerId)
      .limit(1)
      .returns<{ id: string; seller_status: SellerStatus }[]>();

    if (sellerError) {
      console.error("Unable to load seller before moderation.", sellerError);
      return {
        status: "error",
        message: "We could not load that seller application right now. Try again shortly.",
      };
    }

    const seller = sellerRows?.[0];

    if (!seller) {
      return {
        status: "error",
        message: "That seller application no longer exists. Refresh the page.",
      };
    }

    if (!SELLER_ACTIONS_BY_STATUS[seller.seller_status].includes(validation.action)) {
      return {
        status: "error",
        message: `"${actionConfig.shortLabel}" is not available while this application is in its current status. Refresh the page to see the latest options.`,
      };
    }

    const { data: updated, error: rpcError } = await supabase.rpc(
      "admin_set_seller_status",
      {
        p_seller_profile_id: seller.id,
        p_status: actionConfig.status,
        p_note: validation.note,
      },
    );

    if (rpcError || !updated) {
      console.error("Seller moderation RPC failed.", rpcError);
      return {
        status: "error",
        message: rpcError
          ? translateModerationError(rpcError)
          : "We could not apply that moderation decision right now. Try again shortly.",
      };
    }

    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/sellers");
    revalidatePath(`/admin/sellers/${seller.id}`);
    revalidatePath("/admin/shops");
    revalidatePath("/seller/onboarding");
    revalidatePath("/seller/dashboard");
    revalidatePath("/seller/settings");

    return { status: "success", message: actionConfig.successMessage };
  } catch (error) {
    console.error("Unexpected seller moderation failure.", error);
    return {
      status: "error",
      message: "We could not apply that moderation decision right now. Try again shortly.",
    };
  }
}
