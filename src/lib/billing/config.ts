export type PaymentProviderName = "manual" | "stripe";

export function getPaymentProvider(): PaymentProviderName {
  const explicit = process.env.PAYMENT_PROVIDER?.trim().toLowerCase();
  if (explicit === "stripe") return "stripe";
  if (explicit === "manual") return "manual";
  // Use Stripe automatically when its credentials are present.
  if (isStripeConfigured()) return "stripe";
  return "manual";
}

export function getStripeSecretKey(): string | null {
  const value = process.env.STRIPE_SECRET_KEY?.trim();
  return value ? value : null;
}

export function getStripeWebhookSecret(): string | null {
  const value = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  return value ? value : null;
}

export function getInternalWebhookSecret(): string | null {
  const value = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
  return value ? value : null;
}

export function getPaymentBaseUrl(): string {
  const value =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return value ? value.replace(/\/$/, "") : "http://localhost:3000";
}

export function isStripeConfigured(): boolean {
  return Boolean(getStripeSecretKey() && getStripeWebhookSecret());
}