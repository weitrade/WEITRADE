import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { ArrowLeft, UserRound } from "lucide-react";

import { AdminHeader } from "@/components/admin/workspace";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminCustomerDetail } from "@/lib/data/admin";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Customer details") };
}

export default async function AdminCustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/customers");
  const { id } = await params;
  const { data, error } = await getAdminCustomerDetail(id);

  if (error || !data) {
    return (
      <EmptyState
        icon={UserRound}
        title={localize("Customer not found")}
        description={localize(
          "This account does not exist or you do not have access to it.",
        )}
        action={
          <ButtonLink href="/admin/customers" variant="secondary">
            <Translation id="Back to customers" />
          </ButtonLink>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Customer administration")}
        title={data.fullName}
        description={localize.format("{0} · registered {1}", [
          data.email,
          localize.date(data.createdAt),
        ])}
        actions={
          <ButtonLink href="/admin/customers" variant="secondary">
            <ArrowLeft aria-hidden="true" className="size-4" />
            <Translation id="All customers" />
          </ButtonLink>
        }
      />

      <div className="grid gap-6 items-start xl:grid-cols-[minmax(0,1fr)_21rem]">
        <Card className="min-w-0 overflow-hidden rounded-panel">
          <CardBody className="space-y-4">
            <h2 className="font-display text-lg font-bold tracking-[-0.025em] text-ink">
              {localize("Profile")}
            </h2>
            <dl className="grid rounded-card bg-brand-50/50 p-4 gap-x-6 gap-y-3 sm:grid-cols-2">
              <div>
                <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                  {localize("Phone")}
                </dt>
                <dd className="mt-1 text-sm text-ink-soft">
                  {data.phone ?? localize("Not set")}
                </dd>
              </div>
              <div>
                <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                  {localize("Bio")}
                </dt>
                <dd className="mt-1 text-sm text-ink-soft">
                  {data.bio ?? localize("Not set")}
                </dd>
              </div>
              <div>
                <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                  {localize("Shops owned")}
                </dt>
                <dd className="mt-1 text-sm text-ink-soft">{data.shopCount}</dd>
              </div>
              <div>
                <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                  {localize("Seller status")}
                </dt>
                <dd className="mt-1 text-sm text-ink-soft">
                  {data.sellerStatus ?? localize("No seller application")}
                </dd>
              </div>
            </dl>
          </CardBody>
        </Card>

        <Card className="min-w-0 overflow-hidden rounded-panel">
          <CardBody className="space-y-3">
            <h2 className="font-display text-base font-bold tracking-[-0.015em] text-ink">
              {localize("Roles")}
            </h2>
            <div className="flex flex-wrap gap-2">
              {data.roles.length === 0 ? (
                <span className="text-sm text-muted">
                  {localize("No roles assigned")}
                </span>
              ) : (
                data.roles.map((role) => (
                  <Badge
                    key={role}
                    variant={role === "admin" ? "accent" : "outline"}
                  >
                    {role}
                  </Badge>
                ))
              )}
            </div>
            <p className="text-xs leading-relaxed text-muted">
              {localize(
                "Role changes are performed only through the audited administrator process with two-factor confirmation.",
              )}
            </p>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
