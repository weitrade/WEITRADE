import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { ArrowRight, Store } from "lucide-react";

import { ProfileForm } from "@/components/forms/profile-form";
import { SellerHeader } from "@/components/seller/workspace";
import { SellerStatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { InitialsAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { getRoleLabel } from "@/lib/auth/roles";
import { getMySellerApplication } from "@/lib/data/seller";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Seller settings"),
  };
}

export default async function SellerSettingsPage() {
  const localize = translator(await getLocale());

  const auth = await requireRole(["seller"], "/seller/settings");
  const applicationResult = await getMySellerApplication(auth.user.id);
  const application = applicationResult.data;
  const profile = auth.profile;
  const email = auth.user.email ?? profile?.email ?? "";
  const fallbackName =
    profile?.fullName ||
    (typeof auth.user.user_metadata?.full_name === "string"
      ? auth.user.user_metadata.full_name
      : "") ||
    email.split("@")[0] ||
    "Weitrade seller";

  return (
    <div className="space-y-8">
      <SellerHeader
        eyebrow={localize("Seller workspace")}
        title={localize("Settings")}
        description={localize(
          "Manage your personal profile and review the business details linked to your seller account.",
        )}
        actions={
          <Badge variant="accent">
            <Translation id="Seller account" />
          </Badge>
        }
      />

      <div className="grid min-w-0 grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="border-t-4 border-t-brand-700">
          <CardBody>
            <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-ink">
              {localize("Personal profile")}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              {localize(
                "This is the same profile customers use. Keep it current so the marketplace can reach you about your shops.",
              )}
            </p>
            <div className="mt-6">
              <ProfileForm
                email={email}
                defaultFullName={fallbackName}
                defaultPhone={profile?.phone ?? ""}
                defaultBio={profile?.bio ?? ""}
              />
            </div>
          </CardBody>
        </Card>

        <aside className="min-w-0 space-y-5 xl:sticky xl:top-24">
          <Card className="bg-brand-50 border-brand-200">
            <CardBody>
              <div className="flex items-center gap-3">
                <InitialsAvatar name={fallbackName} size="lg" />
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-bold tracking-[-0.02em] text-ink">
                    {fallbackName}
                  </p>
                  <p className="truncate text-xs text-muted">{email}</p>
                </div>
              </div>

              <dl className="mt-5 space-y-3 border-t border-line pt-4 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">{localize("Roles")}</dt>
                  <dd className="flex flex-wrap justify-end gap-1.5">
                    {auth.roles.map((role) => (
                      <Badge key={role} variant="outline">
                        {localize(getRoleLabel(role))}
                      </Badge>
                    ))}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">{localize("Member since")}</dt>
                  <dd className="font-medium text-ink-soft">
                    {localize.date(profile?.createdAt ?? auth.user.created_at)}
                  </dd>
                </div>
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <Store aria-hidden="true" className="size-4" />
                </span>
                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                  {localize("Seller business details")}
                </h2>
              </div>

              {applicationResult.error ? (
                <Alert variant="error" className="mt-4">
                  {localize(applicationResult.error)}
                </Alert>
              ) : application ? (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-ink">
                      {application.businessName}
                    </p>
                    <SellerStatusBadge status={application.status} />
                  </div>
                  <p className="text-sm text-muted">
                    {application.businessEmail}
                  </p>
                  {application.businessPhone ? (
                    <p className="text-sm text-muted">
                      {application.businessPhone}
                    </p>
                  ) : null}
                  <p className="text-xs leading-relaxed text-muted">
                    {localize(
                      "Business details are managed through your seller application. Open the onboarding page to review them or follow the review decision.",
                    )}
                  </p>
                  <ButtonLink
                    href="/seller/onboarding"
                    variant="secondary"
                    size="sm"
                    className="mt-1"
                  >
                    {application.status === "rejected"
                      ? localize("Fix & resubmit application")
                      : localize("Open seller application")}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </ButtonLink>
                </div>
              ) : (
                <div className="mt-4">
                  <p className="text-sm leading-relaxed text-muted">
                    {auth.isAdmin
                      ? localize(
                          "Administrator accounts do not need a seller application to use this workspace.",
                        )
                      : localize(
                          "No seller application is on file yet. Apply to sell so an administrator can review your business and unlock shop creation.",
                        )}
                  </p>
                  {!auth.isAdmin ? (
                    <ButtonLink
                      href="/seller/onboarding"
                      variant="secondary"
                      size="sm"
                      className="mt-4"
                    >
                      {localize("Start seller application")}
                      <ArrowRight aria-hidden="true" className="size-4" />
                    </ButtonLink>
                  ) : null}
                </div>
              )}
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}
