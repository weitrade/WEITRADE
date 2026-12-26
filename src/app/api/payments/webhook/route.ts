import { NextResponse } from "next/server";
import { createHmac } from "node:crypto";

import { getInternalWebhookSecret, getStripeWebhookSecret } from "@/lib/billing/config";
import { safeEqual } from "@/lib/security/safe-equal";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const SIGNATURE_TOLERANCE_SECONDS = 300;

function isFreshTimestamp(timestamp: string | null | undefined): timestamp is string {
  if (!timestamp || !/^\d+$/.test(timestamp)) return false;
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  return Number.isFinite(age) && age <= SIGNATURE_TOLERANCE_SECONDS;
}

function verifyStripeSignature(payload: string, signature: string, secret: string): boolean {
  const parts = signature.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const v1 = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
  if (!isFreshTimestamp(timestamp) || v1.length === 0) return false;

  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  return v1.some((value) => safeEqual(value, expected));
}

/**
 * Internal webhooks sign `${timestamp}.${rawBody}` with HMAC-SHA256 and send
 * the hex digest in `x-weitrade-signature` and the unix seconds in
 * `x-weitrade-timestamp`. The timestamp window blocks replays.
 */
function verifyInternalSignature(
  payload: string,
  signature: string,
  timestamp: string | null,
  secret: string,
): boolean {
  if (!isFreshTimestamp(timestamp)) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  return safeEqual(signature, expected);
}

function readStripeAmount(eventType: string | undefined, object: Record<string, unknown>): number | null {
  const value =
    eventType === "payment_intent.succeeded"
      ? (object.amount_received ?? object.amount)
      : object.amount_total;
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

function processingFailed(context: string, error: unknown) {
  console.error(`[payments/webhook] ${context}`, error);
  return NextResponse.json({ error: "Processing failed." }, { status: 500 });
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
  let amountReceived: number | null = null;
  let currency: string | null = null;

  if (stripeSignature && stripeSecret) {
    if (!verifyStripeSignature(rawBody, stripeSignature, stripeSecret)) {
      return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 401 });
    }
    let stripeEvent: StripeEvent;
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

    const eventType = stripeEvent.type;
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
    amountReceived = readStripeAmount(eventType, object);
    currency = typeof object.currency === "string" ? object.currency : null;
    provider = "stripe";

    if (eventType === "checkout.session.expired" || eventType === "payment_intent.payment_failed") {
      if (paymentId) {
        const supabase = await createClient();
        const { error } = await supabase.rpc("mark_subscription_payment_failed", {
          p_payment_id: paymentId,
          p_reason: eventType === "checkout.session.expired" ? "Stripe checkout expired" : "Stripe payment failed",
          p_webhook_secret: internalSecret,
        });
        if (error) return processingFailed("mark failed", error);
      }
      return NextResponse.json({ received: true });
    }

    if (eventType !== "checkout.session.completed" && eventType !== "payment_intent.succeeded") {
      return NextResponse.json({ received: true });
    }

    if (eventType === "checkout.session.completed" && object.payment_status !== "paid") {
      return NextResponse.json({ received: true });
    }

    if (!eventId) {
      return NextResponse.json({ error: "Missing event id." }, { status: 400 });
    }

    // Never settle a payment we cannot verify.
    if (amountReceived === null || !currency) {
      return NextResponse.json({ error: "Missing payment amount or currency." }, { status: 400 });
    }
  } else if (genericSignature) {
    const timestamp = request.headers.get("x-weitrade-timestamp");
    if (!verifyInternalSignature(rawBody, genericSignature, timestamp, internalSecret)) {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    }
    let body: { paymentId?: unknown; providerReference?: unknown; eventId?: unknown };
    try {
      body = JSON.parse(rawBody) as typeof body;
    } catch {
      return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    }
    paymentId = typeof body.paymentId === "string" ? body.paymentId : null;
    providerReference = typeof body.providerReference === "string" ? body.providerReference : null;
    eventId = typeof body.eventId === "string" ? body.eventId : null;
  } else {
    return NextResponse.json({ error: "Missing webhook signature." }, { status: 401 });
  }

  if (!paymentId) {
    return NextResponse.json({ error: "Missing payment id." }, { status: 400 });
  }

  const supabase = await createClient();

  // Only deliveries that finished processing count as duplicates; failed attempts can retry.
  const eventKey = eventId ?? providerReference ?? paymentId;
  const { data: eventRow, error: recordError } = await supabase
    .rpc("record_subscription_payment_event", {
      p_provider: provider,
      p_event_id: eventKey,
      p_event_type: "payment_succeeded",
      p_payload: { paymentId, providerReference, eventId },
      p_webhook_secret: internalSecret,
    })
    .maybeSingle<{ processing_status: string }>();
  if (recordError) return processingFailed("record event", recordError);
  if (eventRow?.processing_status === "duplicate") {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  const completeEvent = (status: "processed" | "failed", message: string | null = null) =>
    supabase.rpc("complete_subscription_payment_event", {
      p_provider: provider,
      p_event_id: eventKey,
      p_status: status,
      p_error_message: message,
      p_webhook_secret: internalSecret,
    });

  const rejectPayment = async (reason: string, clientMessage: string) => {
    await supabase.rpc("mark_subscription_payment_failed", {
      p_payment_id: paymentId,
      p_reason: reason,
      p_webhook_secret: internalSecret,
    });
    await completeEvent("processed");
    return NextResponse.json({ error: clientMessage }, { status: 400 });
  };

  const { data: paymentRows, error: paymentError } = await supabase.rpc("get_subscription_payment_for_webhook", {
    p_payment_id: paymentId,
    p_webhook_secret: internalSecret,
  });
  if (paymentError) {
    await completeEvent("failed", paymentError.message);
    return processingFailed("load payment", paymentError);
  }
  const payment = paymentRows?.[0] as
    | { amount_cents: number; currency: string; status: string; provider: string; seller_profile_id: string }
    | undefined;

  if (!payment) {
    await completeEvent("failed", "Payment not found");
    return NextResponse.json({ error: "Payment not found." }, { status: 404 });
  }

  if (provider === "stripe") {
    if (payment.provider !== "stripe") {
      await completeEvent("processed");
      return NextResponse.json({ error: "Payment provider mismatch." }, { status: 400 });
    }
    if (amountReceived !== payment.amount_cents) {
      return rejectPayment("Stripe amount mismatch", "Payment amount mismatch.");
    }
    if (currency?.toUpperCase() !== payment.currency.toUpperCase()) {
      return rejectPayment("Stripe currency mismatch", "Payment currency mismatch.");
    }
  }

  const { error: markError } = await supabase.rpc("mark_subscription_payment_succeeded", {
    p_payment_id: paymentId,
    p_provider_reference: providerReference,
    p_webhook_secret: internalSecret,
  });
  if (markError) {
    await completeEvent("failed", markError.message);
    return processingFailed("mark succeeded", markError);
  }

  const { error: activateError } = await supabase.rpc("activate_subscription_from_payment", {
    p_payment_id: paymentId,
    p_webhook_secret: internalSecret,
  });
  if (activateError) {
    await completeEvent("failed", activateError.message);
    return processingFailed("activate subscription", activateError);
  }

  const { error: completeError } = await completeEvent("processed");
  if (completeError) console.error("[payments/webhook] complete event", completeError);

  return NextResponse.json({ ok: true });
}
