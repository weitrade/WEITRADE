import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { CreditCard } from "lucide-react";

import { AdminHeader } from "@/components/admin/workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminPayments } from "@/lib/data/subscriptions";
import { activateTestPaymentAction, refundPaymentAction } from "@/lib/billing/actions";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Payments") };
}

export default async function AdminPaymentsPage() {
  const localize = translator(await getLocale());
  await requireAdminMfa("/admin/payments");
  const payments = await getAdminPayments();

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Operations")}
        title={localize("Payments")}
        description={localize("Review subscription payments and refunds.")}
      />
      {payments.data.length === 0 ? (
        <EmptyState compact icon={CreditCard} title={localize("No payments")} description={localize("Payment records will appear here.")} />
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
                    {new Date(payment.createdAt).toLocaleString()} · {payment.provider}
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
                {payment.status === "succeeded" && (
                  <form action={refundPaymentAction} className="grid gap-2 sm:grid-cols-[8rem_1fr_auto]">
                    <input type="hidden" name="paymentId" value={payment.id} />
                    <Input name="amountCents" type="number" min={0} max={payment.amountCents - payment.refundedAmountCents} defaultValue={payment.amountCents - payment.refundedAmountCents} />
                    <Input name="reason" placeholder={localize("Refund reason")} required minLength={5} maxLength={500} />
                    <Button type="submit" size="sm" variant="danger">
                      {localize("Refund")}
                    </Button>
                  </form>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}