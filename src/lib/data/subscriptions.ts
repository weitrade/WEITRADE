import { auth } from "@clerk/nextjs/server";
import "server-only";

import { createClient } from "@/lib/supabase/server";

export interface SubscriptionPlanView {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceRwf: number;
  billingInterval: string;
  productLimit: number;
  themeTier: string;
  sponsoredAllowed: boolean;
  commissionRateBp: number;
  isActive: boolean;
}

export interface SellerSubscriptionView {
  id: string;
  planId: string;
  planName: string;
  planCode: string;
  status: string;
  startsAt: string;
  endsAt: string | null;
  createdAt: string;
}

export async function getSubscriptionPlans(): Promise<{ data: SubscriptionPlanView[]; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subscription_plans")
    .select("*")
    .eq("is_active", true)
    .order("price_rwf", { ascending: true });
  if (error) return { data: [], error: error.message };
  return {
    data: (data ?? []).map((r) => ({
      id: r.id as string,
      code: r.code as string,
      name: r.name as string,
      description: (r.description as string | null) ?? null,
      priceRwf: r.price_rwf as number,
      billingInterval: r.billing_interval as string,
      productLimit: r.product_limit as number,
      themeTier: r.theme_tier as string,
      sponsoredAllowed: r.sponsored_allowed as boolean,
      commissionRateBp: r.commission_rate_bp as number,
      isActive: r.is_active as boolean,
    })),
    error: null,
  };
}

export async function getSellerSubscriptions(): Promise<{ data: SellerSubscriptionView[]; error: string | null }> {
  const supabase = await createClient();
  const { userId } = await auth();
  if (!userId) return { data: [], error: null };

  const { data: profile } = await supabase
    .from("seller_profiles")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  if (!profile) return { data: [], error: null };

  const { data, error } = await supabase
    .from("seller_subscriptions")
    .select("*, subscription_plans(name, code, is_active)")
    .eq("seller_profile_id", profile.id)
    .order("created_at", { ascending: false });
  if (error) return { data: [], error: error.message };
  return {
    data: (data ?? []).map((r) => {
      const plan = (r.subscription_plans as Record<string, unknown> | null) ?? {};
      let status = r.status as string;
      if (status === "active") {
        if (r.ends_at && Date.parse(r.ends_at) <= Date.now()) status = "expired";
        else if (Date.parse(r.starts_at) > Date.now()) status = "scheduled";
        else if (!plan.is_active) status = "inactive";
      }
      return {
        id: r.id as string,
        planId: r.plan_id as string,
        planName: (plan.name as string) ?? "Plan",
        planCode: (plan.code as string) ?? "",
        status,
        startsAt: r.starts_at as string,
        endsAt: (r.ends_at as string | null) ?? null,
        createdAt: r.created_at as string,
      };
    }),
    error: null,
  };
}
