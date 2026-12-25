import {
  getPaymentBaseUrl,
  getPaymentProvider,
  getStripeSecretKey,
  isStripeConfigured,
} from "@/lib/billing/config";

export interface CheckoutSessionResult {
  provider: string;
  checkoutUrl: string | null;
  providerReference: string | null;
  manualInstructions: string | null;
}

export async function createCheckoutSession(input: {
  paymentId: string;
  planName: string;
  amountCents: number;
  currency: string;
}): Promise<CheckoutSessionResult> {
  const provider = getPaymentProvider();

  if (provider === "stripe") {
    if (!isStripeConfigured()) {
      return {
        provider: "manual",
        checkoutUrl: null,
        providerReference: input.paymentId,
        manualInstructions:
          "Stripe is selected but its secret key or webhook secret is missing. Configure STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET.",
      };
    }

    const secretKey = getStripeSecretKey() as string;
    const baseUrl = getPaymentBaseUrl();
    const body = new URLSearchParams();
    body.set("ui_mode", "hosted_page");
    body.set("mode", "payment");
    body.set("billing_address_collection", "auto");
    body.set("phone_number_collection[enabled]", "false");
    body.set("automatic_tax[enabled]", "false");
    body.set("allow_promotion_codes", "false");
    body.set("submit_type", "auto");
    body.set("integration_identifier", "hosted_mobile_app_0001");
    body.set("origin_context", "mobile_app");
    body.set("success_url", `${baseUrl}/seller/subscriptions?payment=success&payment_id=${input.paymentId}`);
    body.set("cancel_url", `${baseUrl}/seller/subscriptions?payment=cancelled&payment_id=${input.paymentId}`);
    body.set("client_reference_id", input.paymentId);
    body.set("metadata[payment_id]", input.paymentId);
    body.set("payment_intent_data[metadata][payment_id]", input.paymentId);
    body.set("line_items[0][quantity]", "1");
    body.set("line_items[0][price_data][currency]", input.currency.toLowerCase());
    body.set("line_items[0][price_data][unit_amount]", String(input.amountCents));
    body.set("line_items[0][price_data][product_data][name]", `${input.planName} subscription`);

    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": input.paymentId,
      },
      body,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Stripe checkout creation failed: ${text.slice(0, 200)}`);
    }

    const session = (await response.json()) as { id: string; url: string | null };
    return {
      provider: "stripe",
      checkoutUrl: session.url,
      providerReference: session.id,
      manualInstructions: null,
    };
  }

  return {
    provider: "manual",
    checkoutUrl: null,
    providerReference: input.paymentId,
    manualInstructions:
      "Payment is recorded as pending. Complete payment with the reference shown, then an administrator can verify and activate it.",
  };
}