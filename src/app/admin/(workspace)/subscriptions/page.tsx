import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { CreditCard } from "lucide-react";

import { AdminHeader } from "@/components/admin/workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Select } from "@/components/ui/input";
import { requireAdminMfa } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { assignSubscriptionAction } from "@/lib/admin/subscriptions";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Subscriptions") };
}

export default async function AdminSubscriptionsPage() {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/subscriptions");
  const supabase = await createClient();

  const [{ data: plans }, { data: profiles }, { data: subs }] =
    await Promise.all([
      supabase
        .from("subscription_plans")
        .select("*")
        .order("price_rwf", { ascending: true }),
      supabase
        .from("seller_profiles")
        .select("id, business_name, user_id")
        .order("business_name"),
      supabase
        .from("seller_subscriptions")
        .select("*, subscription_plans(name)")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Business")}
        title={localize("Subscriptions")}
        description={localize(
          "Assign plans to sellers. Payments are deferred; status is set manually by admins.",
        )}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_1.3fr]">
        <Card className="rounded-panel border-t-4 border-t-brand-700">
          <CardBody>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              {localize("Assign a plan")}
            </h2>
            <form action={assignSubscriptionAction} className="mt-5 grid gap-5">
              <Field
                htmlFor="sub-seller"
                label={localize("Seller")}
                className="min-w-0"
              >
                <Select id="sub-seller" name="sellerProfileId" required>
                  {(profiles ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.business_name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                htmlFor="sub-plan"
                label={localize("Plan")}
                className="min-w-0"
              >
                <Select id="sub-plan" name="planId" required>
                  {(plans ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Button type="submit">{localize("Assign")}</Button>
            </form>
          </CardBody>
        </Card>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-ink">
            {localize("Recent subscriptions")}
          </h2>
          {(subs ?? []).length === 0 ? (
            <EmptyState
              compact
              icon={CreditCard}
              eyebrow={localize("Subscriptions")}
              title={localize("No subscriptions")}
              description={localize(
                "Assign a plan to a seller to get started.",
              )}
            />
          ) : (
            <div className="space-y-4">
              {(subs ?? []).map((s) => {
                const plan =
                  (s.subscription_plans as { name?: string } | null) ?? {};
                return (
                  <Card key={s.id} className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-ink">
                          {plan.name ?? localize("Plan")}
                        </p>
                        <p className="mt-0.5 text-sm text-muted">
                          {new Date(s.starts_at as string).toLocaleDateString()}{" "}
                          –{" "}
                          {s.ends_at
                            ? new Date(s.ends_at as string).toLocaleDateString()
                            : localize("ongoing")}
                        </p>
                      </div>
                      <Badge
                        variant={s.status === "active" ? "success" : "outline"}
                      >
                        {s.status as string}
                      </Badge>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
