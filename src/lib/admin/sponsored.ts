"use server";

import { getEntitlements } from "@/lib/data/entitlements";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireAdminMfa } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  id: z.string().uuid(),
  status: z.enum(["approved", "rejected"]),
  adminNote: z.string().max(500).optional(),
});

export async function reviewSponsoredAction(formData: FormData) {
  await requireAdminMfa("/admin/promotions");
  const parsed = schema.safeParse({
    id: formData.get("id"),
    status: formData.get("status"),
    adminNote: formData.get("adminNote") ?? undefined,
  });
  if (!parsed.success) redirect("/admin/promotions?error=invalid");
  const supabase = await createClient();
  if (parsed.data.status === "approved") {
    const { data: listing } = await supabase.from("sponsored_listings")
      .select("shop_id").eq("id", parsed.data.id).maybeSingle();
    if (!listing || !(await getEntitlements(listing.shop_id))?.sponsored) {
      redirect("/admin/promotions?error=plan");
    }
  }
  const { error } = await supabase.rpc("admin_review_sponsored", {
    p_id: parsed.data.id,
    p_status: parsed.data.status,
    p_admin_note: parsed.data.adminNote ?? null,
  });
  if (error) redirect(`/admin/promotions?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/promotions");
  redirect("/admin/promotions");
}
