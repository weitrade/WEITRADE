import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { getEntitlements } from "@/lib/data/entitlements";
import { getSellerSubscriptions, getSubscriptionPlans, getSellerPayments } from "@/lib/data/subscriptions";
import type { Metadata } from "next";
import { Check, CreditCard, Wallet } from "lucide-react";

import { SellerHeader } from "@/components/seller/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/guards";
import { startSubscriptionCheckoutAction } from "@/lib/billing/actions";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Subscriptions & billing") };
}

export default async function SellerSubscriptionsPage() {
  const localize = translator(await getLocale());

  await requireRole(["seller"], "/seller/subscriptions");
  const [plans, subs, payments, entitlement] = await Promise.all([
    getSubscriptionPlans(),
    getSellerSubscriptions(),
    getSellerPayments(),
    getEntitlements(null),
  ]);

  return (
    <div className="space-y-8">
      <SellerHeader
        eyebrow={localize("Business")}
        title={localize("Subscriptions & billing")}
        description={localize(
          "Choose a plan, track usage, and review payment records. New subscriptions activate after payment verification.",
        )}
      />

      {entitlement && (
        <Alert variant="info">
          {entitlement.name} · {entitlement.used}/{entitlement.limit}{" "}
          {localize("products")} · {entitlement.shopLimit} {localize("shops")} ·{" "}
          {entitlement.premium
            ? localize("Premium features included")
            : localize("Standard features")}
        </Alert>
      )}

      {subs.error ? <Alert variant="error">{localize(subs.error)}</Alert> : null}
      {plans.error ? <Alert variant="error">{localize(plans.error)}</Alert> : null}
      {payments.error ? (
        <Alert variant="error">{localize(payments.error)}</Alert>
      ) : null}

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-ink">
          {localize("Subscription history")}
        </h2>
        {subs.data.length === 0 ? (
          <EmptyState
            compact
            icon={CreditCard}
            eyebrow={localize("Free tier")}
            title={localize("No subscription yet")}
            description={localize(
              "You are on the free tier: no product uploads until a plan is activated.",
            )}
          />
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {subs.data.map((s) => (
              <Card key={s.id} className="border-brand-200 bg-brand-50 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-display font-bold text-ink">{s.planName}</p>
                    <p className="mt-0.5 text-sm text-muted">
                      {new Date(s.startsAt).toLocaleDateString()} –{" "}
                      {s.endsAt
                        ? new Date(s.endsAt).toLocaleDateString()
                        : localize("ongoing")}
                    </p>
                  </div>
                  <Badge variant={s.status === "active" ? "success" : "outline"} dot={s.status === "active"}>
                    {s.status}
                  </Badge>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-ink">
          {localize("Available plans")}
        </h2>
        {plans.data.length === 0 ? (
          <EmptyState compact icon={CreditCard} title={localize("No plans configured")} description={localize("Plan definitions will appear here once an administrator creates them.")} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {plans.data.map((p) => (
              <Card key={p.id} className="flex min-w-0 flex-col overflow-hidden p-6">
                <div className="-mx-6 -mt-6 flex flex-wrap items-center justify-between gap-3 bg-brand-950 p-5">
                  <p className="font-display text-xl font-bold tracking-tight text-white">{p.name}</p>
                  <Badge variant={p.priceCents === 0 ? "success" : "accent"}>
                    {p.priceCents === 0 ? localize("Free") : `$${(p.priceCents / 100).toFixed(2)}`}
                  </Badge>
                </div>
                {p.description ? <p className="mt-5 text-sm leading-relaxed text-muted">{p.description}</p> : null}
                <ul className="mt-4 space-y-2 border-t border-line pt-4 text-sm text-ink-soft">
                  <li className="flex items-start gap-2">
                    <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-600" />
                    {localize("Up to")} {p.productLimit} {localize("products")} · {p.shopLimit} {localize("shops")}
                  </li>
                  <li className="flex items-start gap-2">
                    <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-600" />
                    {p.themeTier === "premium" ? localize("Premium storefront fonts") : localize("Standard storefront font")}
                  </li>
                  <li className="flex items-start gap-2">
                    <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-600" />
                    {p.sponsoredAllowed ? localize("Sponsored listings allowed") : localize("No sponsored listings")}
                  </li>
                  <li className="flex items-start gap-2">
                    <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-600" />
                    {localize("Commission rate")} {(p.commissionRateBp / 100).toFixed(2)}%
                  </li>
                </ul>
                <form action={startSubscriptionCheckoutAction} className="mt-5">
                  <input type="hidden" name="planId" value={p.id} />
                  <Button type="submit" className="w-full">
                    {localize("Subscribe")}
                  </Button>
                </form>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-ink">
          {localize("Payment history")}
        </h2>
        {payments.data.length === 0 ? (
          <EmptyState compact icon={Wallet} title={localize("No payments yet")} description={localize("Payments you start will appear here.")} />
        ) : (
          <div className="space-y-3">
            {payments.data.map((payment) => (
              <Card key={payment.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{payment.planName}</p>
                    <p className="mt-0.5 text-sm text-muted">
                      {new Date(payment.createdAt).toLocaleString()} · {payment.provider}
                    </p>
                    <p className="mt-0.5 text-xs text-muted break-all">{payment.id}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-ink">
                      ${(payment.amountCents / 100).toFixed(2)} {payment.currency}
                    </p>
                    <Badge variant={payment.status === "succeeded" ? "success" : "outline"}>{payment.status}</Badge>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}