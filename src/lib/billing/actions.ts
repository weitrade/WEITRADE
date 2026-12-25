"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireRole } from "@/lib/auth/guards";
import { requireAdminMfa } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { createCheckoutSession } from "@/lib/billing/provider";
import {
  getInternalWebhookSecret,
  getPaymentProvider,
  getStripeSecretKey,
} from "@/lib/billing/config";

const uuidSchema = z.string().uuid();

export async function startSubscriptionCheckoutAction(formData: FormData) {
  await requireRole(["seller"], "/seller/subscriptions");
  const planId = uuidSchema.safeParse(formData.get("planId"));
  if (!planId.success) redirect("/seller/subscriptions?error=invalid-plan");

  const supabase = await createClient();
  const { data: plan, error: planError } = await supabase
    .from("subscription_plans")
    .select("id, name, price_cents, currency")
    .eq("id", planId.data)
    .eq("is_active", true)
    .eq("is_current", true)
    .maybeSingle();
  if (planError || !plan) redirect("/seller/subscriptions?error=plan-unavailable");

  const idempotencyKey = crypto.randomUUID();
  const { data: paymentRows, error: paymentError } = await supabase.rpc(
    "create_subscription_payment",
    { p_plan_id: plan.id, p_idempotency_key: idempotencyKey },
  );
  if (paymentError || !paymentRows?.[0]) {
    redirect(
      `/seller/subscriptions?error=${encodeURIComponent(paymentError?.message ?? "payment-failed")}`,
    );
  }
  const payment = paymentRows[0] as { id: string };

  await supabase.rpc("attach_subscription_payment_provider", {
    p_payment_id: payment.id,
    p_provider: getPaymentProvider(),
    p_provider_reference: null,
  });

  let session;
  try {
    session = await createCheckoutSession({
      paymentId: payment.id,
      planName: plan.name as string,
      amountCents: plan.price_cents as number,
      currency: plan.currency as string,
    });
  } catch (error) {
    redirect(
      `/seller/subscriptions?error=${encodeURIComponent(
        error instanceof Error ? error.message : "checkout-failed",
      )}`,
    );
  }

  if (session.providerReference) {
    await supabase.rpc("attach_subscription_payment_provider", {
      p_payment_id: payment.id,
      p_provider: session.provider,
      p_provider_reference: session.providerReference,
    });
  }

  revalidatePath("/seller/subscriptions");
  if (session.checkoutUrl) redirect(session.checkoutUrl);
  redirect(
    `/seller/subscriptions?payment=pending&reference=${encodeURIComponent(payment.id)}${
      session.manualInstructions
        ? `&message=${encodeURIComponent(session.manualInstructions)}`
        : ""
    }`,
  );
}

export async function cancelSubscriptionAction(formData: FormData) {
  await requireAdminMfa("/admin/subscriptions");
  const subscriptionId = uuidSchema.safeParse(formData.get("subscriptionId"));
  const reason = String(formData.get("reason") ?? "").trim();
  if (!subscriptionId.success) redirect("/admin/subscriptions?error=invalid-subscription");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_cancel_subscription", {
    p_subscription_id: subscriptionId.data,
    p_reason: reason || "Cancelled by administrator",
  });
  if (error) {
    redirect(`/admin/subscriptions?error=${encodeURIComponent(error.message)}`);
  }
  revalidatePath("/admin/subscriptions");
  revalidatePath("/seller/subscriptions");
  redirect("/admin/subscriptions");
}

export async function refundPaymentAction(formData: FormData) {
  await requireAdminMfa("/admin/subscriptions");
  const paymentId = uuidSchema.safeParse(formData.get("paymentId"));
  const amount = Number(formData.get("amountCents"));
  const reason = String(formData.get("reason") ?? "").trim();
  if (!paymentId.success || !Number.isInteger(amount) || amount < 0) {
    redirect("/admin/subscriptions?error=invalid-refund");
  }
  const supabase = await createClient();
  const { data: paymentRows } = await supabase
    .from("subscription_payments")
    .select("id, status, amount_cents, refund_amount_cents, provider, provider_reference")
    .eq("id", paymentId.data)
    .maybeSingle();
  const payment = paymentRows as {
    id: string;
    status: string;
    amount_cents: number;
    refund_amount_cents: number;
    provider: string;
    provider_reference: string | null;
  } | null;
  if (!payment) redirect("/admin/subscriptions?error=payment-not-found");

  const stripeSecret = getStripeSecretKey();
  if (payment.provider === "stripe" && stripeSecret) {
    const available = payment.amount_cents - payment.refund_amount_cents;
    if (amount > available) redirect("/admin/subscriptions?error=refund-exceeds-available");

    let paymentIntent = payment.provider_reference;
    if (paymentIntent?.startsWith("cs_")) {
      const sessionResponse = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(paymentIntent)}`,
        { headers: { Authorization: `Bearer ${stripeSecret}` } },
      );
      const session = (await sessionResponse.json()) as { payment_intent?: string; error?: { message?: string } };
      if (!sessionResponse.ok || !session.payment_intent) {
        redirect(
          `/admin/subscriptions?error=${encodeURIComponent(
            session.error?.message ?? "Unable to resolve Stripe payment intent",
          )}`,
        );
      }
      paymentIntent = session.payment_intent;
    }

    if (!paymentIntent) redirect("/admin/subscriptions?error=missing-stripe-reference");

    const body = new URLSearchParams();
    if (paymentIntent.startsWith("pi_")) body.set("payment_intent", paymentIntent);
    else if (paymentIntent.startsWith("ch_")) body.set("charge", paymentIntent);
    else body.set("payment_intent", paymentIntent);
    body.set("amount", String(amount));
    body.set("metadata[payment_id]", payment.id);
    body.set("metadata[reason]", reason || "Refunded by administrator");

    const refundResponse = await fetch("https://api.stripe.com/v1/refunds", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeSecret}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": `weitrade-refund-${payment.id}-${amount}-${reason}`,
      },
      body,
    });
    const refund = (await refundResponse.json()) as {
      status?: string;
      id?: string;
      error?: { message?: string };
    };
    if (!refundResponse.ok || refund.status !== "succeeded") {
      redirect(
        `/admin/subscriptions?error=${encodeURIComponent(
          refund.error?.message ?? `Stripe refund not confirmed (${refund.status ?? "unknown"})`,
        )}`,
      );
    }
  }

  const { error } = await supabase.rpc("admin_refund_payment", {
    p_payment_id: paymentId.data,
    p_refund_amount_cents: amount,
    p_reason: reason || "Refunded by administrator",
  });
  if (error) {
    redirect(`/admin/subscriptions?error=${encodeURIComponent(error.message)}`);
  }
  revalidatePath("/admin/subscriptions");
  revalidatePath("/admin/payments");
  redirect("/admin/subscriptions");
}

export async function expireSubscriptionsAction() {
  await requireAdminMfa("/admin/subscriptions");
  const supabase = await createClient();
  const { error } = await supabase.rpc("expire_seller_subscriptions");
  if (error) {
    redirect(`/admin/subscriptions?error=${encodeURIComponent(error.message)}`);
  }
  revalidatePath("/admin/subscriptions");
  revalidatePath("/seller/subscriptions");
  redirect("/admin/subscriptions");
}

export async function activateTestPaymentAction(formData: FormData) {
  await requireAdminMfa("/admin/subscriptions");
  const paymentId = uuidSchema.safeParse(formData.get("paymentId"));
  if (!paymentId.success) redirect("/admin/subscriptions?error=invalid-payment");
  const secret = getInternalWebhookSecret();
  if (!secret) {
    redirect("/admin/subscriptions?error=payment-webhook-secret-missing");
  }
  const supabase = await createClient();
  const { error: markError } = await supabase.rpc("mark_subscription_payment_succeeded", {
    p_payment_id: paymentId.data,
    p_provider_reference: "admin-test-activation",
    p_webhook_secret: secret,
  });
  if (markError) {
    redirect(`/admin/subscriptions?error=${encodeURIComponent(markError.message)}`);
  }
  const { error: activateError } = await supabase.rpc("activate_subscription_from_payment", {
    p_payment_id: paymentId.data,
    p_webhook_secret: secret,
  });
  if (activateError) {
    redirect(`/admin/subscriptions?error=${encodeURIComponent(activateError.message)}`);
  }
  revalidatePath("/admin/subscriptions");
  revalidatePath("/seller/subscriptions");
  redirect("/admin/subscriptions");
}