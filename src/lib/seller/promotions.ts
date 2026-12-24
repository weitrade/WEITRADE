"use server";

import { getEntitlements } from "@/lib/data/entitlements";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireRole } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  shopId: z.string().uuid(),
  productId: z.string().uuid().optional().or(z.literal("")).transform((v) => (v === "" ? undefined : v)),
  title: z.string().min(3).max(120),
  requestedStart: z.string().min(1),
  requestedEnd: z.string().min(1),
});

export async function requestSponsoredAction(formData: FormData) {
  await requireRole(["seller"], "/seller/promotions");
  const parsed = schema.safeParse({
    shopId: formData.get("shopId"),
    productId: formData.get("productId") ?? "",
    title: formData.get("title"),
    requestedStart: formData.get("requestedStart"),
    requestedEnd: formData.get("requestedEnd"),
  });
  if (!parsed.success) redirect("/seller/promotions?error=invalid");
  if (!(await getEntitlements(parsed.data.shopId))?.sponsored) {
    redirect("/seller/promotions?error=plan");
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_sponsored_listing", {
    p_shop_id: parsed.data.shopId,
    p_product_id: parsed.data.productId ?? null,
    p_title: parsed.data.title,
    p_requested_start: parsed.data.requestedStart,
    p_requested_end: parsed.data.requestedEnd,
  });
  if (error) redirect(`/seller/promotions?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/seller/promotions");
  redirect("/seller/promotions");
}
