import { auth } from "@clerk/nextjs/server";
import "server-only";

import { createClient } from "@/lib/supabase/server";

export interface SubscriptionPlanView {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceCents: number;
  currency: string;
  durationDays: number | null;
  priceRwf: number;
  billingInterval: string;
  shopLimit: number;
  premiumCustomization: boolean;
  advancedAnalytics: boolean;
  sponsoredListingEligibility: boolean;
  internationalSelling: string;
  prioritySupport: boolean;
  isCurrent: boolean;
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
    .eq("is_current", true)
    .order("price_cents", { ascending: true });
  if (error) return { data: [], error: error.message };
  return {
    data: (data ?? []).map((r) => ({
      id: r.id as string,
      code: r.code as string,
      name: r.name as string,
      description: (r.description as string | null) ?? null,
      priceCents: r.price_cents as number,
      currency: (r.currency as string) ?? "USD",
      durationDays: (r.duration_days as number | null) ?? null,
      priceRwf: r.price_rwf as number,
      billingInterval: r.billing_interval as string,
      shopLimit: (r.shop_limit as number) ?? 1,
      premiumCustomization: (r.premium_customization as boolean) ?? false,
      advancedAnalytics: (r.advanced_analytics as boolean) ?? false,
      sponsoredListingEligibility: (r.sponsored_listing_eligibility as boolean) ?? false,
      internationalSelling: (r.international_selling as string) ?? "basic",
      prioritySupport: (r.priority_support as boolean) ?? false,
      isCurrent: (r.is_current as boolean) ?? true,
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

export interface SubscriptionPaymentView {
  id: string;
  planId: string;
  planName: string;
  planCode: string;
  amountCents: number;
  currency: string;
  status: string;
  provider: string;
  providerReference: string | null;
  createdAt: string;
  paidAt: string | null;
  refundedAmountCents: number;
}

export async function getSellerPayments(): Promise<{
  data: SubscriptionPaymentView[];
  error: string | null;
}> {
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
    .from("subscription_payments")
    .select("*, subscription_plans(name, code)")
    .eq("seller_profile_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return { data: [], error: error.message };

  return {
    data: (data ?? []).map((r) => {
      const plan = (r.subscription_plans as Record<string, unknown> | null) ?? {};
      return {
        id: r.id as string,
        planId: r.plan_id as string,
        planName: (plan.name as string) ?? "Plan",
        planCode: (plan.code as string) ?? "",
        amountCents: r.amount_cents as number,
        currency: r.currency as string,
        status: r.status as string,
        provider: r.provider as string,
        providerReference: (r.provider_reference as string | null) ?? null,
        createdAt: r.created_at as string,
        paidAt: (r.paid_at as string | null) ?? null,
        refundedAmountCents: (r.refund_amount_cents as number) ?? 0,
      };
    }),
    error: null,
  };
}

export async function getAdminPayments(): Promise<{
  data: (SubscriptionPaymentView & { sellerProfileId: string; businessName: string })[];
  error: string | null;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subscription_payments")
    .select("*, subscription_plans(name, code), seller_profiles(business_name)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return { data: [], error: error.message };

  return {
    data: (data ?? []).map((r) => {
      const plan = (r.subscription_plans as Record<string, unknown> | null) ?? {};
      const seller = (r.seller_profiles as Record<string, unknown> | null) ?? {};
      return {
        id: r.id as string,
        sellerProfileId: r.seller_profile_id as string,
        businessName: (seller.business_name as string) ?? "Seller",
        planId: r.plan_id as string,
        planName: (plan.name as string) ?? "Plan",
        planCode: (plan.code as string) ?? "",
        amountCents: r.amount_cents as number,
        currency: r.currency as string,
        status: r.status as string,
        provider: r.provider as string,
        providerReference: (r.provider_reference as string | null) ?? null,
        createdAt: r.created_at as string,
        paidAt: (r.paid_at as string | null) ?? null,
        refundedAmountCents: (r.refund_amount_cents as number) ?? 0,
      };
    }),
    error: null,
  };
}
