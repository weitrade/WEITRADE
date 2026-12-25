"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getAuthContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/utils";

const shopIdSchema = z.string().uuid();
const sellerIdSchema = z.string().min(5).max(120);

export async function toggleShopFollowAction(formData: FormData) {
  const auth = await getAuthContext();
  const shopIdResult = shopIdSchema.safeParse(formData.get("shopId"));
  const slug = String(formData.get("slug") ?? "").trim();
  const nextPath = safeNextPath(String(formData.get("nextPath") ?? ""), "");

  if (!auth) {
    const destination = slug ? `/shop/${slug}` : nextPath || "/";
    redirect(`/login?next=${encodeURIComponent(destination)}`);
  }
  if (!shopIdResult.success) return;

  const shopId = shopIdResult.data;
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("shop_follows")
    .select("id")
    .eq("shop_id", shopId)
    .maybeSingle();

  if (existing) {
    await supabase.from("shop_follows").delete().eq("shop_id", shopId);
  } else {
    await supabase.from("shop_follows").insert({
      follower_id: auth.user.id,
      shop_id: shopId,
    });
  }

  revalidatePath("/customer/following");
  revalidatePath("/seller/followers");
  revalidatePath("/customer/notifications");
  revalidatePath("/seller/notifications");
  if (slug) revalidatePath(`/shop/${slug}`);
  if (nextPath) revalidatePath(nextPath);
  revalidatePath("/");
  revalidatePath("/search");
}

export async function toggleSellerFollowAction(formData: FormData) {
  const auth = await getAuthContext();
  const sellerIdResult = sellerIdSchema.safeParse(formData.get("sellerId"));
  const nextPath = safeNextPath(String(formData.get("nextPath") ?? ""), "");

  if (!auth) {
    redirect(`/login?next=${encodeURIComponent(nextPath || "/")}`);
  }
  if (!sellerIdResult.success) return;

  const sellerId = sellerIdResult.data;
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("seller_follows")
    .select("id")
    .eq("seller_id", sellerId)
    .maybeSingle();

  if (existing) {
    await supabase.from("seller_follows").delete().eq("seller_id", sellerId);
  } else {
    await supabase.from("seller_follows").insert({
      follower_id: auth.user.id,
      seller_id: sellerId,
    });
  }

  revalidatePath("/customer/following");
  revalidatePath("/seller/followers");
  revalidatePath("/customer/notifications");
  revalidatePath("/seller/notifications");
  if (nextPath) revalidatePath(nextPath);
}