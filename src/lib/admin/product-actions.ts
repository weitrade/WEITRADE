"use server";

import { revalidatePath } from "next/cache";

import { getAccountSecurity } from "@/lib/auth/mfa-server";
import { getAuthContext } from "@/lib/auth/session";
import type { ModerationFormState } from "@/lib/forms/state";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { ProductStatus } from "@/types/domain";
import { PRODUCT_ACTIONS_BY_STATUS, PRODUCT_MODERATION_ACTIONS } from "@/lib/admin/product-moderation";
import type { ProductModerationAction } from "@/lib/admin/product-moderation";
import { validateModerationInput } from "@/lib/validation/moderation";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NOT_CONNECTED_MESSAGE = "Moderation is temporarily unavailable. Please try again shortly.";
const MFA_REQUIRED_MESSAGE = "Verify a two-factor authenticator code in Security & MFA before applying moderation decisions.";
const STEP_UP_REQUIRED_MESSAGE = "This high-risk action requires a recently confirmed authenticator code (within the last 15 minutes). Confirm a fresh code in Security & MFA and try again.";


function translateProductModerationError(error: { code?: string; message?: string }): string {
  const message = error.message?.toLowerCase() ?? "";
  if (message.includes("multi-factor") || message.includes("aal2")) return MFA_REQUIRED_MESSAGE;
  if (error.code === "23514" && message.includes("at least one product image")) {
    return "Publication cannot be restored because this product has no images.";
  }
  if (message.includes("only administrators")) return "Only administrators can moderate products.";
  if (message.includes("reason is required") || message.includes("between 5 and 500")) {
    return "Add a short reason (between 5 and 500 characters) so the record is complete.";
  }
  if (message.includes("not found") || error.code === "P0002") return "That product no longer exists. Refresh the page.";
  if (error.code === "42501" || message.includes("permission denied") || message.includes("row-level security")) {
    return "Your account is not allowed to moderate this product.";
  }
  return "We could not apply that moderation decision right now. Try again shortly.";
}

export async function moderateProductAction(
  _previousState: ModerationFormState,
  formData: FormData,
): Promise<ModerationFormState> {
  const productId = String(formData.get("targetId") ?? "");
  const rawAction = String(formData.get("action") ?? "");
  const rawNote = String(formData.get("note") ?? "");

  if (!UUID_PATTERN.test(productId)) {
    return { status: "error", message: "We could not identify that product. Refresh the page." };
  }

  const validation = validateModerationInput<ProductModerationAction>(
    rawAction,
    rawNote,
    PRODUCT_MODERATION_ACTIONS,
  );

  const isKnownAction = Object.hasOwn(PRODUCT_MODERATION_ACTIONS, rawAction);

  if (!validation.ok) {
    return {
      status: "error",
      message: isKnownAction ? "Check the moderation note and try again." : "Choose a moderation action.",
      fieldErrors: isKnownAction ? { note: validation.error } : { action: validation.error },
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONNECTED_MESSAGE };
  }

  const auth = await getAuthContext();
  if (!auth) return { status: "error", message: "Your session has expired. Sign in again." };
  if (!auth.isAdmin) return { status: "error", message: "Only administrators can moderate products." };

  const security = await getAccountSecurity();
  if (!security.security.isAal2) return { status: "error", message: MFA_REQUIRED_MESSAGE };
  if (validation.action === "suspend" && !security.security.recentAal2) {
    return { status: "error", message: STEP_UP_REQUIRED_MESSAGE };
  }

  try {
    const supabase = await createClient();
    const { data: productRows, error: productError } = await supabase
      .from("products")
      .select("id, shop_id, status")
      .eq("id", productId)
      .limit(1)
      .returns<Array<{ id: string; shop_id: string; status: ProductStatus }>>();

    if (productError) {
      console.error("Unable to load product before moderation.", productError);
      return { status: "error", message: "We could not load that product right now. Try again shortly." };
    }

    const product = productRows?.[0];
    if (!product) return { status: "error", message: "That product no longer exists. Refresh the page." };

    if (!PRODUCT_ACTIONS_BY_STATUS[product.status].includes(validation.action)) {
      return {
        status: "error",
        message: `This action is not available while the product is ${product.status}. Refresh the page.`,
      };
    }

    const rpcName =
      validation.action === "suspend" ? "admin_suspend_product" : "admin_restore_product";

    const { data: updated, error: rpcError } = await supabase.rpc(rpcName, {
      p_product_id: product.id,
      p_reason: validation.note ?? "",
    });

    if (rpcError || !updated) {
      console.error("Product moderation RPC failed.", rpcError);
      return {
        status: "error",
        message: rpcError
          ? translateProductModerationError(rpcError)
          : "We could not apply that moderation decision right now. Try again shortly.",
      };
    }

    const shopRows = await supabase
      .from("shops")
      .select("slug")
      .eq("id", product.shop_id)
      .limit(1)
      .returns<Array<{ slug: string }>>();

    const shopSlug = shopRows.data?.[0]?.slug;

    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${product.id}`);
    revalidatePath("/products");
    revalidatePath("/search");
    if (shopSlug) revalidatePath(`/shop/${shopSlug}`);

    return {
      status: "success",
      message:
        validation.action === "suspend"
          ? PRODUCT_MODERATION_ACTIONS.suspend.successMessage
          : PRODUCT_MODERATION_ACTIONS.restore.successMessage,
    };
  } catch (error) {
    console.error("Unexpected product moderation failure.", error);
    return { status: "error", message: "We could not apply that moderation decision right now. Try again shortly." };
  }
}
