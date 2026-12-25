import { NextResponse } from "next/server";

import { getInternalWebhookSecret, getStripeWebhookSecret } from "@/lib/billing/config";
import { createClient } from "@/lib/supabase/server";
import { createHmac } from "node:crypto";

export const runtime = "nodejs";

function safeEqual(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  if (aBytes.length !== bBytes.length) return false;
  let result = 0;
  for (let i = 0; i < aBytes.length; i += 1) {
    result |= aBytes[i] ^ bBytes[i];
  }
  return result === 0;
}

function verifyStripeSignature(payload: string, signature: string, secret: string): boolean {
  const parts = signature.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const v1 = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
  if (!timestamp || v1.length === 0) return false;

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;

  const signedPayload = `${timestamp}.${payload}`;
  const expected = createHmac("sha256", secret)
    .update(signedPayload)
    .digest("hex");

  return v1.some((value) => safeEqual(value, expected));
}

type StripeEvent = {
  id?: string;
  type?: string;
  livemode?: boolean;
  data?: { object?: Record<string, unknown> };
};

export async function POST(request: Request) {
  const rawBody = await request.text();
  const internalSecret = getInternalWebhookSecret();
  if (!internalSecret) {
    return NextResponse.json({ error: "Webhook secret is not configured." }, { status: 503 });
  }

  const stripeSignature = request.headers.get("stripe-signature");
  const stripeSecret = getStripeWebhookSecret();
  const genericSignature = request.headers.get("x-weitrade-signature");

  let paymentId: string | null = null;
  let providerReference: string | null = null;
  let provider = "manual";
  let eventId: string | null = null;
  let stripeEvent: StripeEvent | null = null;
  let amountTotal: number | null = null;
  let currency: string | null = null;

  if (stripeSignature && stripeSecret) {
    if (!verifyStripeSignature(rawBody, stripeSignature, stripeSecret)) {
      return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 401 });
    }
    try {
      stripeEvent = JSON.parse(rawBody) as StripeEvent;
    } catch {
      return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    }

    // Stripe secret keys use sk_test_/sk_live_; webhook secrets do not encode mode.
    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
    const keyIsTest = stripeKey.startsWith("sk_test_");
    const keyIsLive = stripeKey.startsWith("sk_live_");
    if (keyIsTest && stripeEvent.livemode === true) {
      return NextResponse.json({ error: "Live-mode Stripe event rejected in sandbox." }, { status: 403 });
    }
    if (keyIsLive && stripeEvent.livemode === false) {
      return NextResponse.json({ error: "Test-mode Stripe event rejected in live mode." }, { status: 403 });
    }

    const object = stripeEvent.data?.object ?? {};
    const metadata = (object.metadata as Record<string, unknown> | undefined) ?? {};
    paymentId =
      (metadata.payment_id as string | undefined) ??
      (object.client_reference_id as string | undefined) ??
      null;
    providerReference =
      (object.payment_intent as string | undefined) ??
      (object.id as string | undefined) ??
      null;
    eventId = stripeEvent.id ?? null;
    amountTotal = typeof object.amount_total === "number" ? object.amount_total : null;
    currency = typeof object.currency === "string" ? object.currency : null;
    provider = "stripe";

    const eventType = stripeEvent.type;

    // Reject failed or expired checkouts without activating anything.
    if (eventType === "checkout.session.expired") {
      if (paymentId) {
        const supabase = await createClient();
        await supabase.rpc("mark_subscription_payment_failed", {
          p_payment_id: paymentId,
          p_reason: "Stripe checkout expired",
          p_webhook_secret: internalSecret,
        });
      }
      return NextResponse.json({ received: true });
    }

    if (eventType === "payment_intent.payment_failed") {
      if (paymentId) {
        const supabase = await createClient();
        await supabase.rpc("mark_subscription_payment_failed", {
          p_payment_id: paymentId,
          p_reason: "Stripe payment failed",
          p_webhook_secret: internalSecret,
        });
      }
      return NextResponse.json({ received: true });
    }

    if (eventType === "checkout.session.completed" && object.payment_status && object.payment_status !== "paid") {
      return NextResponse.json({ received: true });
    }

    if (
      eventType !== "checkout.session.completed" &&
      eventType !== "payment_intent.succeeded"
    ) {
      return NextResponse.json({ received: true });
    }
  } else if (genericSignature) {
    const expected = createHmac("sha256", internalSecret)
      .update(rawBody)
      .digest("hex");
    if (!safeEqual(genericSignature, expected)) {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    }
    let body: { paymentId?: string; providerReference?: string | null; eventId?: string };
    try {
      body = JSON.parse(rawBody) as typeof body;
    } catch {
      return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    }
    paymentId = body.paymentId ?? null;
    providerReference = body.providerReference ?? null;
    eventId = body.eventId ?? null;
  } else {
    return NextResponse.json({ error: "Missing webhook signature." }, { status: 401 });
  }

  if (!paymentId) {
    return NextResponse.json({ error: "Missing payment id." }, { status: 400 });
  }

  const supabase = await createClient();

  // Duplicate delivery protection: only process an event once.
  const eventKey = eventId ?? providerReference ?? paymentId;
  const { data: eventRows } = await supabase.rpc("record_subscription_payment_event", {
    p_provider: provider,
    p_event_id: eventKey,
    p_event_type: "payment_succeeded",
    p_payload: { paymentId, providerReference, eventId },
    p_webhook_secret: internalSecret,
  });
  if (eventRows?.[0]?.processing_status === "duplicate") {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  // Verify the payment amount and currency before activation.
  const { data: paymentRows } = await supabase.rpc("get_subscription_payment_for_webhook", {
    p_payment_id: paymentId,
    p_webhook_secret: internalSecret,
  });
  const payment = paymentRows?.[0] as
    | {
        amount_cents: number;
        currency: string;
        status: string;
        provider: string;
        seller_profile_id: string;
      }
    | undefined;

  if (!payment) {
    return NextResponse.json({ error: "Payment not found." }, { status: 404 });
  }

  // A Stripe webhook may only settle payments that were created for Stripe.
  if (provider === "stripe" && payment.provider !== "stripe") {
    return NextResponse.json({ error: "Payment provider mismatch." }, { status: 400 });
  }

  if (provider === "stripe" && amountTotal !== null && amountTotal !== payment.amount_cents) {
    await supabase.rpc("mark_subscription_payment_failed", {
      p_payment_id: paymentId,
      p_reason: "Stripe amount mismatch",
      p_webhook_secret: internalSecret,
    });
    return NextResponse.json({ error: "Payment amount mismatch." }, { status: 400 });
  }

  if (provider === "stripe" && currency && currency.toUpperCase() !== payment.currency.toUpperCase()) {
    await supabase.rpc("mark_subscription_payment_failed", {
      p_payment_id: paymentId,
      p_reason: "Stripe currency mismatch",
      p_webhook_secret: internalSecret,
    });
    return NextResponse.json({ error: "Payment currency mismatch." }, { status: 400 });
  }

  const { error: markError } = await supabase.rpc("mark_subscription_payment_succeeded", {
    p_payment_id: paymentId,
    p_provider_reference: providerReference,
    p_webhook_secret: internalSecret,
  });
  if (markError) {
    return NextResponse.json({ error: markError.message }, { status: 400 });
  }

  const { error: activateError } = await supabase.rpc("activate_subscription_from_payment", {
    p_payment_id: paymentId,
    p_webhook_secret: internalSecret,
  });
  if (activateError) {
    return NextResponse.json({ error: activateError.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
