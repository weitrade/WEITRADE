import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { CreditCard, Wallet } from "lucide-react";

import { AdminHeader } from "@/components/admin/workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { requireAdminMfa } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { assignSubscriptionAction } from "@/lib/admin/subscriptions";
import {
  cancelSubscriptionAction,
  refundPaymentAction,
  expireSubscriptionsAction,
  activateTestPaymentAction,
} from "@/lib/billing/actions";
import { getAdminPayments } from "@/lib/data/subscriptions";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Subscriptions & monetization") };
}

export default async function AdminSubscriptionsPage() {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/subscriptions");
  const supabase = await createClient();

  const [{ data: plans }, { data: profiles }, { data: subs }, payments] = await Promise.all([
    supabase
      .from("subscription_plans")
      .select("*")
      .eq("is_active", true)
      .eq("is_current", true)
      .order("price_cents", { ascending: true }),
    supabase.from("seller_profiles").select("id, business_name, user_id").order("business_name"),
    supabase.from("seller_subscriptions").select("*, subscription_plans(name, code)").order("created_at", { ascending: false }).limit(100),
    getAdminPayments(),
  ]);

  const revenueCents = payments.data
    .filter((payment) => payment.status === "succeeded")
    .reduce((sum, payment) => sum + payment.amountCents - payment.refundedAmountCents, 0);

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Business")}
        title={localize("Subscriptions & monetization")}
        description={localize(
          "Manage plans, assign or cancel subscriptions, verify payments, and process refunds.",
        )}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-muted">{localize("Active subscriptions")}</p>
          <p className="mt-2 font-display text-3xl font-bold text-ink">
            {(subs ?? []).filter((row) => row.status === "active").length}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted">{localize("Payments")}</p>
          <p className="mt-2 font-display text-3xl font-bold text-ink">{payments.data.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted">{localize("Net revenue (USD cents)")}</p>
          <p className="mt-2 font-display text-3xl font-bold text-ink">{revenueCents}</p>
        </Card>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_1.3fr]">
        <Card className="rounded-panel border-t-4 border-t-brand-700">
          <CardBody>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              {localize("Assign a plan")}
            </h2>
            <form action={assignSubscriptionAction} className="mt-5 grid gap-5">
              <Field htmlFor="sub-seller" label={localize("Seller")} className="min-w-0">
                <Select id="sub-seller" name="sellerProfileId" required>
                  {(profiles ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.business_name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field htmlFor="sub-plan" label={localize("Plan")} className="min-w-0">
                <Select id="sub-plan" name="planId" required>
                  {(plans ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (${((p.price_cents as number) / 100).toFixed(2)})
                    </option>
                  ))}
                </Select>
              </Field>
              <Button type="submit">{localize("Assign")}</Button>
            </form>

            <form action={expireSubscriptionsAction} className="mt-6">
              <Button type="submit" variant="secondary" className="w-full">
                {localize("Expire overdue subscriptions")}
              </Button>
            </form>
          </CardBody>
        </Card>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-ink">
            {localize("Recent subscriptions")}
          </h2>
          {(subs ?? []).length === 0 ? (
            <EmptyState compact icon={CreditCard} eyebrow={localize("Subscriptions")} title={localize("No subscriptions")} description={localize("Assign a plan to a seller to get started.")} />
          ) : (
            <div className="space-y-4">
              {(subs ?? []).map((s) => {
                const plan = (s.subscription_plans as { name?: string; code?: string } | null) ?? {};
                return (
                  <Card key={s.id} className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-ink">{plan.name ?? localize("Plan")}</p>
                        <p className="mt-0.5 text-sm text-muted">
                          {new Date(s.starts_at as string).toLocaleDateString()} –{" "}
                          {s.ends_at ? new Date(s.ends_at as string).toLocaleDateString() : localize("ongoing")}
                        </p>
                      </div>
                      <Badge variant={s.status === "active" ? "success" : "outline"}>{s.status as string}</Badge>
                    </div>
                    {s.status !== "cancelled" && (
                      <form action={cancelSubscriptionAction} className="mt-4 grid gap-2">
                        <input type="hidden" name="subscriptionId" value={s.id as string} />
                        <Textarea name="reason" placeholder={localize("Cancellation reason")} required minLength={5} maxLength={500} />
                        <Button type="submit" variant="danger" size="sm">
                          {localize("Cancel subscription")}
                        </Button>
                      </form>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-ink">
          {localize("Payments")}
        </h2>
        {payments.data.length === 0 ? (
          <EmptyState compact icon={Wallet} title={localize("No payments")} description={localize("Payment records will appear here.")} />
        ) : (
          <div className="space-y-4">
            {payments.data.map((payment) => (
              <Card key={payment.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">
                      {payment.businessName} · {payment.planName}
                    </p>
                    <p className="mt-0.5 text-sm text-muted">
                      {new Date(payment.createdAt).toLocaleString()} · {payment.provider} · {payment.id}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-ink">
                      ${(payment.amountCents / 100).toFixed(2)} {payment.currency}
                    </p>
                    <Badge variant={payment.status === "succeeded" ? "success" : "outline"}>{payment.status}</Badge>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {payment.status === "pending" && (
                    <form action={activateTestPaymentAction}>
                      <input type="hidden" name="paymentId" value={payment.id} />
                      <Button type="submit" size="sm" variant="secondary">
                        {localize("Verify & activate (test)")}
                      </Button>
                    </form>
                  )}
                </div>

                {payment.status === "succeeded" && (
                  <form action={refundPaymentAction} className="mt-4 grid gap-2 sm:grid-cols-[8rem_1fr_auto]">
                    <input type="hidden" name="paymentId" value={payment.id} />
                    <Input name="amountCents" type="number" min={0} max={payment.amountCents - payment.refundedAmountCents} defaultValue={payment.amountCents - payment.refundedAmountCents} />
                    <Input name="reason" placeholder={localize("Refund reason")} required minLength={5} maxLength={500} />
                    <Button type="submit" size="sm" variant="danger">
                      {localize("Refund")}
                    </Button>
                  </form>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}