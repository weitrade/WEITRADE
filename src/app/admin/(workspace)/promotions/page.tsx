import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { Megaphone } from "lucide-react";

import { AdminHeader } from "@/components/admin/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getSponsoredListings } from "@/lib/data/sponsored";
import { reviewSponsoredAction } from "@/lib/admin/sponsored";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Promotions") };
}

export default async function AdminPromotionsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/promotions");
  const res = await getSponsoredListings();
  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Business")}
        title={localize("Promotions")}
        description={localize(
          "Sponsored listing requests from sellers. Approve or reject with a note.",
        )}
      />
      {(await searchParams).error && (
        <Alert variant="error">
          {localize("Review failed. Approval requires an eligible shop plan.")}
        </Alert>
      )}
      {res.error ? <Alert variant="error">{localize(res.error)}</Alert> : null}
      {res.data.length === 0 ? (
        <EmptyState
          compact
          icon={Megaphone}
          eyebrow={localize("Promotions")}
          title={localize("No sponsored requests")}
          description={localize("Seller promotion requests will appear here.")}
        />
      ) : (
        <div className="space-y-3">
          {res.data.map((s) => (
            <Card key={s.id}>
              <CardBody className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display font-bold tracking-[-0.015em] text-ink">
                      {localize(s.title)}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {new Date(s.requestedStart).toLocaleDateString()} –{" "}
                      {new Date(s.requestedEnd).toLocaleDateString()}
                    </p>
                    {s.adminNote ? (
                      <p className="mt-1 text-sm text-muted">
                        {localize("Note:")} {s.adminNote}
                      </p>
                    ) : null}
                  </div>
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
                {s.status === "pending" ? (
                  <form
                    action={reviewSponsoredAction}
                    className="flex flex-wrap items-end gap-3 rounded-card bg-brand-50/60 p-3"
                  >
                    <input type="hidden" name="id" value={s.id} />
                    <div className="min-w-0 basis-48 grow">
                      <label
                        htmlFor={`note-${s.id}`}
                        className="mb-2 block text-sm font-semibold"
                      >
                        {localize("Admin note")}
                      </label>
                      <Input
                        id={`note-${s.id}`}
                        type="text"
                        name="adminNote"
                        placeholder={localize("Admin note")}
                      />
                    </div>
                    <Button type="submit" name="status" value="approved">
                      {localize("Approve")}
                    </Button>
                    <Button
                      type="submit"
                      name="status"
                      value="rejected"
                      variant="secondary"
                    >
                      {localize("Reject")}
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
