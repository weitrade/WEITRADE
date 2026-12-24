"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireAdminMfa } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const assignSchema = z.object({
  sellerProfileId: z.string().uuid(),
  planId: z.string().uuid(),
});

export async function assignSubscriptionAction(formData: FormData) {
  await requireAdminMfa("/admin/subscriptions");
  const parsed = assignSchema.safeParse({
    sellerProfileId: formData.get("sellerProfileId"),
    planId: formData.get("planId"),
  });
  if (!parsed.success) redirect("/admin/subscriptions?error=invalid");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_assign_subscription", {
    p_seller_profile_id: parsed.data.sellerProfileId,
    p_plan_id: parsed.data.planId,
  });
  if (error) redirect(`/admin/subscriptions?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/subscriptions");
  revalidatePath("/seller/subscriptions");
  redirect("/admin/subscriptions");
}
