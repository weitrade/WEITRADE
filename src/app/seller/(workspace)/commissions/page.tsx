import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { money } from "@/lib/markets";
import type { Metadata } from "next";
import { Percent } from "lucide-react";

import { SellerHeader } from "@/components/seller/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { totals } from "@/lib/markets";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Commissions") };
}

export default async function SellerCommissionsPage() {
  const localize = translator(await getLocale());

  await requireRole(["seller"], "/seller/commissions");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("commission_records")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-8">
      <SellerHeader
        eyebrow={localize("Business")}
        title={localize("Commissions")}
        description={localize(
          "Commission amounts calculated from delivered orders. Payments are deferred.",
        )}
      />
      {error ? <Alert variant="error">{localize(error.message)}</Alert> : null}
      {error ? null : (data ?? []).length === 0 ? (
        <EmptyState
          compact
          icon={Percent}
          eyebrow={localize("Commission records")}
          title={localize("No commission records yet")}
          description={localize(
            "Records appear once your orders are delivered.",
          )}
        />
      ) : (
        <div className="space-y-4">
          <section className="rounded-panel bg-brand-950 p-6 text-white">
            <h2 className="text-sm font-bold text-gold-300">
              {localize("Seller earnings · Latest")} {data?.length}{" "}
              {localize("records")}
            </h2>
            <p className="mt-2 font-display text-3xl font-bold">
              {totals(
                (data ?? []).filter((c) => c.status !== "reversed"),
                (c) => Number(c.seller_earning_rwf),
              )}
            </p>
            <p className="mt-2 text-sm text-brand-100">
              {localize("After commission, before payout")}
            </p>
          </section>
          {(data ?? []).map((c) => (
            <Card key={c.id} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="grid w-full grid-cols-2 gap-4 text-sm sm:grid-cols-4 xl:flex-1">
                  <div>
                    <p className="text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-muted">
                      {localize("Gross")}
                    </p>
                    <p className="mt-0.5 font-semibold text-ink">
                      {money(
                        c.gross_amount_rwf as number,
                        c.currency as string,
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-muted">
                      {localize("Rate")}
                    </p>
                    <p className="mt-0.5 font-semibold text-ink">
                      {((c.commission_rate_bp as number) / 100).toFixed(2)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-muted">
                      {localize("Commission")}
                    </p>
                    <p className="mt-0.5 font-semibold text-ink">
                      {money(
                        c.commission_amount_rwf as number,
                        c.currency as string,
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-muted">
                      {localize("You earn")}
                    </p>
                    <p className="mt-1 font-display text-lg font-bold text-brand-800">
                      {money(
                        c.seller_earning_rwf as number,
                        c.currency as string,
                      )}
                    </p>
                  </div>
                </div>
                <Badge variant={c.status === "pending" ? "warning" : "success"}>
                  {c.status as string}
                </Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
