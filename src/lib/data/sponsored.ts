import "server-only";

import { createClient } from "@/lib/supabase/server";

export interface SponsoredView {
  id: string;
  shopId: string;
  productId: string | null;
  title: string;
  requestedStart: string;
  requestedEnd: string;
  status: string;
  adminNote: string | null;
  createdAt: string;
}

export async function getSponsoredListings(): Promise<{ data: SponsoredView[]; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sponsored_listings")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return { data: [], error: error.message };
  return {
    data: (data ?? []).map((r) => ({
      id: r.id as string,
      shopId: r.shop_id as string,
      productId: (r.product_id as string | null) ?? null,
      title: r.title as string,
      requestedStart: r.requested_start as string,
      requestedEnd: r.requested_end as string,
      status: r.status as string,
      adminNote: (r.admin_note as string | null) ?? null,
      createdAt: r.created_at as string,
    })),
    error: null,
  };
}
