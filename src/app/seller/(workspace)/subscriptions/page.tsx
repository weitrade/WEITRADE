import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { getEntitlements } from "@/lib/data/entitlements";
import type { Metadata } from "next";
import { Check, CreditCard } from "lucide-react";

import { SellerHeader } from "@/components/seller/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/guards";
import {
  getSellerSubscriptions,
  getSubscriptionPlans,
} from "@/lib/data/subscriptions";
import { formatRwf } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Subscriptions & plans") };
}

export default async function SellerSubscriptionsPage() {
  const localize = translator(await getLocale());

  await requireRole(["seller"], "/seller/subscriptions");
  const [plans, subs] = await Promise.all([
    getSubscriptionPlans(),
    getSellerSubscriptions(),
  ]);

  const plan = await getEntitlements(null);

  return (
    <div className="space-y-8">
      <SellerHeader
        eyebrow={localize("Business")}
        title={localize("Subscriptions & plans")}
        description={localize(
          "Choose a plan to unlock higher product limits, premium themes and sponsored placements. Payments are handled outside the platform for now.",
        )}
      />

      {plan && (
        <Alert variant="info">
          {plan.name} · {plan.limit} {localize("products per shop ·")}{" "}
          {plan.premium ? localize("Premium fonts") : localize("Manrope only")}{" "}
          ·{" "}
          {plan.sponsored
            ? localize("Sponsored listings included")
            : localize("No sponsored listings")}
        </Alert>
      )}
      {subs.error ? (
        <Alert variant="error">{localize(subs.error)}</Alert>
      ) : null}
      {plans.error ? (
        <Alert variant="error">{localize(plans.error)}</Alert>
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
              "You are on the default free tier (10 products per shop). Upgrade below to unlock more.",
            )}
          />
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {subs.data.map((s) => (
              <Card key={s.id} className="border-brand-200 bg-brand-50 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-display font-bold text-ink">
                      {s.planName}
                    </p>
                    <p className="mt-0.5 text-sm text-muted">
                      {new Date(s.startsAt).toLocaleDateString()} –{" "}
                      {s.endsAt
                        ? new Date(s.endsAt).toLocaleDateString()
                        : localize("ongoing")}
                    </p>
                  </div>
                  <Badge
                    variant={s.status === "active" ? "success" : "outline"}
                    dot={s.status === "active"}
                  >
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
          <EmptyState
            compact
            icon={CreditCard}
            title={localize("No plans configured")}
            description={localize(
              "Plan definitions will appear here once an administrator creates them.",
            )}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {plans.data.map((p) => (
              <Card
                key={p.id}
                className="flex min-w-0 flex-col overflow-hidden p-6"
              >
                <div className="-mx-6 -mt-6 flex flex-wrap items-center justify-between gap-3 bg-brand-950 p-5">
                  <p className="font-display text-xl font-bold tracking-tight text-white">
                    {p.name}
                  </p>
                  <Badge variant={p.priceRwf === 0 ? "success" : "accent"}>
                    {p.priceRwf === 0
                      ? localize("Free")
                      : formatRwf(p.priceRwf)}
                  </Badge>
                </div>
                {p.description ? (
                  <p className="mt-5 text-sm leading-relaxed text-muted">
                    {p.description}
                  </p>
                ) : null}
                <ul className="mt-4 space-y-2 border-t border-line pt-4 text-sm text-ink-soft">
                  <li className="flex items-start gap-2">
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-brand-600"
                    />
                    {localize("Up to")} {p.productLimit}{" "}
                    {localize("products per shop")}
                  </li>
                  <li className="flex items-start gap-2">
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-brand-600"
                    />
                    {p.themeTier === "premium"
                      ? localize("Premium storefront fonts")
                      : localize("Standard storefront font")}
                  </li>
                  <li className="flex items-start gap-2">
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-brand-600"
                    />
                    {p.sponsoredAllowed
                      ? localize("Sponsored listings allowed")
                      : localize("No sponsored listings")}
                  </li>
                  <li className="flex items-start gap-2">
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-brand-600"
                    />
                    {localize("Commission rate")}{" "}
                    {(p.commissionRateBp / 100).toFixed(2)}%
                  </li>
                </ul>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
