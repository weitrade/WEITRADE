"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireAdminMfa } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().trim().min(5).max(500),
});

export async function reverseCommissionAction(formData: FormData) {
  await requireAdminMfa("/admin/commissions");
  const parsed = schema.safeParse({
    orderId: formData.get("orderId"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) redirect("/admin/commissions?error=invalid");
  const supabase = await createClient();
  const { error } = await supabase.rpc("reverse_commission", {
    p_order_id: parsed.data.orderId,
    p_reason: parsed.data.reason,
  });
  if (error) redirect(`/admin/commissions?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/commissions");
  redirect("/admin/commissions");
}
