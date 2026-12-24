import { totals } from "@/lib/markets";
import { auth } from "@clerk/nextjs/server";
import "server-only";

import { createClient } from "@/lib/supabase/server";

export interface SellerAnalytics {
  shopVisits: number;
  productViews: number;
  orders: number;
  revenueRwf: number;
  revenue?: string;
  error: string | null;
}

export async function getSellerAnalytics(): Promise<SellerAnalytics> {
  const supabase = await createClient();
  const { userId } = await auth();
  if (!userId)
    return {
      shopVisits: 0,
      productViews: 0,
      orders: 0,
      revenueRwf: 0,
      error: null,
    };

  const { data: profile } = await supabase
    .from("seller_profiles")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  if (!profile)
    return {
      shopVisits: 0,
      productViews: 0,
      orders: 0,
      revenueRwf: 0,
      error: null,
    };

  const { data: shops } = await supabase
    .from("shops")
    .select("id")
    .eq("owner_id", userId);
  const shopIds = (shops ?? []).map((s) => s.id as string);
  if (shopIds.length === 0)
    return {
      shopVisits: 0,
      productViews: 0,
      orders: 0,
      revenueRwf: 0,
      error: null,
    };

  const [visitsRes, viewsRes, ordersRes] = await Promise.all([
    supabase
      .from("shop_visits")
      .select("id", { count: "exact", head: true })
      .in("shop_id", shopIds),
    supabase
      .from("product_views")
      .select("id", { count: "exact", head: true })
      .in("shop_id", shopIds),
    supabase
      .from("orders")
      .select("currency,total_rwf, status")
      .in("shop_id", shopIds),
  ]);

  const orders = ordersRes.data ?? [];
  const delivered = orders.filter((o) => o.status === "delivered");
  const revenue = delivered
    .filter((o) => o.currency === "RWF")
    .reduce((sum, o) => sum + (o.total_rwf as number), 0);

  return {
    shopVisits: visitsRes.count ?? 0,
    productViews: viewsRes.count ?? 0,
    orders: orders.length,
    revenue: totals(delivered, (o) => Number(o.total_rwf)),
    revenueRwf: revenue,
    error: null,
  };
}
