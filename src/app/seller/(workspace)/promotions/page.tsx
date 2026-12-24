import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { getEntitlements } from "@/lib/data/entitlements";
import type { Metadata } from "next";
import { Megaphone } from "lucide-react";

import { SellerHeader } from "@/components/seller/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select } from "@/components/ui/input";
import { requireRole } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getSponsoredListings } from "@/lib/data/sponsored";
import { requestSponsoredAction } from "@/lib/seller/promotions";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Promotions") };
}

export default async function SellerPromotionsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const localize = translator(await getLocale());

  const { user } = await requireRole(["seller"], "/seller/promotions");
  const supabase = await createClient();
  const { data: shops } = await supabase
    .from("shops")
    .select("id, name")
    .eq("owner_id", user.id);
  const plan = await getEntitlements(null);
  const { error } = await searchParams;
  const sponsored = await getSponsoredListings();

  return (
    <div className="space-y-8">
      <SellerHeader
        eyebrow={localize("Business")}
        title={localize("Promotions")}
        description={localize(
          "Request a sponsored placement for your shop or a product.",
        )}
      />
      {sponsored.error ? (
        <Alert variant="error">{localize(sponsored.error)}</Alert>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Card className="border-t-4 border-t-brand-700">
          <CardBody>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              {localize("Request a placement")}
            </h2>
            {error && (
              <Alert variant="error">
                {localize(
                  "The request could not be submitted. Check your plan and dates.",
                )}
              </Alert>
            )}
            {!plan?.sponsored ? (
              <p className="mt-3 text-sm text-muted">
                {plan
                  ? localize("Your plan does not include sponsored listings.")
                  : localize("Plan eligibility is unavailable. Please retry.")}
              </p>
            ) : (
              <form
                action={requestSponsoredAction}
                className="mt-4 grid gap-4 sm:grid-cols-2"
              >
                <Field htmlFor="promo-shop" label={localize("Shop")}>
                  <Select id="promo-shop" name="shopId" required>
                    {(shops ?? []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field htmlFor="promo-title" label={localize("Title")}>
                  <Input id="promo-title" name="title" required />
                </Field>
                <Field htmlFor="promo-start" label={localize("Start date")}>
                  <Input
                    id="promo-start"
                    type="date"
                    name="requestedStart"
                    required
                  />
                </Field>
                <Field htmlFor="promo-end" label={localize("End date")}>
                  <Input
                    id="promo-end"
                    type="date"
                    name="requestedEnd"
                    required
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Button type="submit">{localize("Request placement")}</Button>
                </div>
              </form>
            )}
          </CardBody>
        </Card>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-ink">
            {localize("My requests")}
          </h2>
          {sponsored.data.length === 0 ? (
            <EmptyState
              compact
              icon={Megaphone}
              eyebrow={localize("Promotions")}
              title={localize("No requests yet")}
              description={localize(
                "Your sponsored placement requests will appear here.",
              )}
            />
          ) : (
            <div className="space-y-4">
              {sponsored.data.map((s) => (
                <Card key={s.id} className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-semibold text-ink">
                      {localize(s.title)}
                    </p>
                    <Badge
                      variant={
                        s.status === "approved"
                          ? "success"
                          : s.status === "rejected"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {s.status}
                    </Badge>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
