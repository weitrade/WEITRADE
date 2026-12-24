import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";

import { ProfileForm } from "@/components/forms/profile-form";
import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/alert";
import { InitialsAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/guards";
import { getRoleLabel } from "@/lib/auth/roles";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "My profile",
};

export default async function CustomerProfilePage() {
  const auth = await requireUser("/customer/profile");
  const profile = auth.profile;
  const email = auth.user.email ?? profile?.email ?? "";
  const fallbackName =
    profile?.fullName ||
    (typeof auth.user.user_metadata?.full_name === "string"
      ? auth.user.user_metadata.full_name
      : "") ||
    email.split("@")[0] ||
    "Weitrade user";

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Customer account"
        title="My profile"
        description="Keep your personal details up to date. Change your sign-in email from Security & sign-in."
        actions={<Badge variant="brand">Customer account</Badge>}
      />

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardBody>
            <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-ink">
              Personal details
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              These details are visible only to you and marketplace administrators
              who need them for support.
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

        <aside className="space-y-5">
          <Card>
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
                  <dt className="text-muted">Roles</dt>
                  <dd className="flex flex-wrap justify-end gap-1.5">
                    {auth.roles.map((role) => (
                      <Badge key={role} variant="outline">
                        {getRoleLabel(role)}
                      </Badge>
                    ))}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">Member since</dt>
                  <dd className="font-medium text-ink-soft">
                    {formatDate(profile?.createdAt ?? auth.user.created_at)}
                  </dd>
                </div>
              </dl>
            </CardBody>
          </Card>

          <Alert variant="info" title="Your data, protected">
            <p className="flex items-start gap-2">
              <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>
                You can read and update only your own profile. Email addresses and
                role assignments cannot be changed from this form.
              </span>
            </p>
          </Alert>
        </aside>
      </div>
    </div>
  );
}
