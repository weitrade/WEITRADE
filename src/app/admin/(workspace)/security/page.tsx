import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { UserProfile } from "@clerk/nextjs";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { getAccountSecurity } from "@/lib/auth/mfa-server";
import { summarizeSecurity } from "@/lib/auth/security-status";
import { safeNextPath } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Security & MFA"),
  };
}

interface AdminSecurityPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function safeAdminNext(raw: string): string {
  const candidate = safeNextPath(raw, "");
  if (!candidate || candidate === "/admin/security") return "";
  if (!candidate.startsWith("/admin/") && candidate !== "/admin") return "";
  return candidate;
}

export default async function AdminSecurityPage({
  searchParams,
}: AdminSecurityPageProps) {
  const localize = translator(await getLocale());

  const auth = await requireRole(["admin"], "/admin/security");
  const [security, params] = await Promise.all([
    getAccountSecurity(),
    searchParams,
  ]);
  const notice = typeof params.notice === "string" ? params.notice : null;
  const nextPath = safeAdminNext(
    typeof params.next === "string" ? params.next : "",
  );
  const isAal2 = security.security.isAal2;
  const summary = summarizeSecurity(security.security);

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Admin security")}
        title={localize("Security & two-factor authentication")}
        description={localize(
          "Administrator accounts must verify an authenticator app before opening marketplace oversight pages or recording moderation decisions. Sensitive actions check your session's second-factor verification on the server.",
        )}
        actions={
          isAal2 && nextPath ? (
            <ButtonLink href={nextPath}>
              <Translation id="Continue to workspace" />
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          ) : undefined
        }
      />

      {notice === "mfa-required" ? (
        <Alert
          variant="warning"
          title={localize("Two-factor verification required")}
        >
          {nextPath
            ? localize(
                "Verify your authenticator code to continue to the admin page you requested.",
              )
            : localize(
                "Verify your authenticator code to unlock the admin workspace.",
              )}
        </Alert>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-3">
        {[
          {
            icon: ShieldCheck,
            title: "MFA enforced in the database",
            body: "Sensitive moderation actions check your session's second-factor claim on the server, not only in the interface.",
          },
          {
            icon: KeyRound,
            title: "Second factor for admin actions",
            body: "Administrator sessions need a verified second factor before moderation RPCs and admin writes are allowed.",
          },
          {
            icon: ShieldCheck,
            title: "Audited decisions",
            body: "Moderation writes append-only audit rows with actor, reason, previous and new state, and a correlation ID.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title} className="rounded-panel p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex size-10 items-center justify-center rounded-card bg-brand-950 text-gold-300 ring-1 ring-inset ring-brand-100">
                  <Icon aria-hidden="true" className="size-4.5" />
                </span>
                <Badge variant="brand">{localize("Live")}</Badge>
              </div>
              <h2 className="mt-4 font-display text-lg font-bold tracking-tight text-brand-950">
                {localize(item.title)}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                {item.body}
              </p>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              {localize("Account security and authenticator app")}
            </h2>
            <Badge variant={isAal2 ? "success" : "warning"}>
              {localize(summary.label)}
            </Badge>
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            {isAal2
              ? localize(
                  "This session has verified a second factor. You can continue to the admin workspace.",
                )
              : localize(
                  "Enroll an authenticator app or verify your code in the secure account panel below. After verifying, sign in again so the admin session includes the second-factor claim.",
                )}
          </p>
          <Suspense
            fallback={
              <p className="text-sm text-muted">
                <Translation id="Loading account settings…" />
              </p>
            }
          >
            <div className="min-w-0 overflow-x-auto">
              <UserProfile routing="hash" />
            </div>
          </Suspense>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
            {localize("About admin roles and recovery")}
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
            {localize(
              "Administrator access is granted only through a trusted bootstrap process and cannot be assigned, upgraded or removed from ordinary workspace screens.",
            )}{" "}
            {auth.profile?.fullName ||
              auth.user.email ||
              localize("This account")}{" "}
            {localize(
              "keeps normal customer and seller access alongside the admin role. If you lose your authenticator, recover your account through the verified email recovery flow and ask another administrator to confirm your identity before enrolling a replacement device.",
            )}
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
