import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { money } from "@/lib/markets";
import type { Metadata } from "next";
import { Percent } from "lucide-react";

import { AdminHeader } from "@/components/admin/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getCommissions } from "@/lib/data/commissions";
import { reverseCommissionAction } from "@/lib/admin/commissions";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Commissions") };
}

export default async function AdminCommissionsPage() {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/commissions");
  const res = await getCommissions();
  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Business")}
        title={localize("Commissions")}
        description={localize(
          "Commission records calculated from delivered orders. Payments are deferred.",
        )}
      />
      {res.error ? <Alert variant="error">{localize(res.error)}</Alert> : null}
      {res.data.length === 0 ? (
        <EmptyState
          compact
          icon={Percent}
          eyebrow={localize("Commissions")}
          title={localize("No commission records yet")}
          description={localize(
            "Records are created when orders are delivered.",
          )}
        />
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {res.data.map((c) => (
            <Card key={c.id}>
              <CardBody className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-sm font-semibold text-brand-900">
                      {c.orderId}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                      {localize("Gross")} {money(c.grossAmountRwf, c.currency)}{" "}
                      {localize("· Commission")}{" "}
                      {money(c.commissionAmountRwf, c.currency)}{" "}
                      {localize("· Seller earns")}{" "}
                      <span className="font-semibold text-ink">
                        {money(c.sellerEarningRwf, c.currency)}
                      </span>
                    </p>
                  </div>
                  <Badge
                    variant={c.status === "reversed" ? "outline" : "brand"}
                  >
                    {c.status}
                  </Badge>
                </div>
                {c.status !== "reversed" ? (
                  <form
                    action={reverseCommissionAction}
                    className="flex flex-wrap items-end gap-3 rounded-card bg-brand-50/60 p-3"
                  >
                    <input type="hidden" name="orderId" value={c.orderId} />
                    <div className="min-w-0 basis-56 grow">
                      <label
                        htmlFor={`reason-${c.orderId}`}
                        className="mb-2 block text-sm font-semibold"
                      >
                        {localize("Reversal reason")}
                      </label>
                      <Input
                        id={`reason-${c.orderId}`}
                        type="text"
                        name="reason"
                        required
                        minLength={5}
                        maxLength={500}
                        placeholder={localize("Reversal reason (5–500 chars)")}
                      />
                    </div>
                    <Button type="submit" variant="secondary" size="md">
                      {localize("Reverse")}
                    </Button>
                  </form>
                ) : null}
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
