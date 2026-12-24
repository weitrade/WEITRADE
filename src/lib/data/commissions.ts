import "server-only";

import { createClient } from "@/lib/supabase/server";

export interface CommissionView {
  id: string;
  orderId: string;
  shopId: string;
  currency: string;
  grossAmountRwf: number;
  commissionRateBp: number;
  commissionAmountRwf: number;
  sellerEarningRwf: number;
  status: string;
  createdAt: string;
}

export async function getCommissions(): Promise<{
  data: CommissionView[];
  error: string | null;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("commission_records")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return { data: [], error: error.message };
  return {
    data: (data ?? []).map((r) => ({
      id: r.id as string,
      orderId: r.order_id as string,
      shopId: r.shop_id as string,
      currency: r.currency as string,
      grossAmountRwf: r.gross_amount_rwf as number,
      commissionRateBp: r.commission_rate_bp as number,
      commissionAmountRwf: r.commission_amount_rwf as number,
      sellerEarningRwf: r.seller_earning_rwf as number,
      status: r.status as string,
      createdAt: r.created_at as string,
    })),
    error: null,
  };
}
