import type { Metadata } from "next";
import { Store, UserRound, Package, CircleCheck, ArrowRight } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/lib/auth/guards";
import { getRoleLabel } from "@/lib/auth/roles";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Customer dashboard",
};

export default async function CustomerDashboardPage() {
  const auth = await requireUser("/customer/dashboard");
  const profile = auth.profile;

  const fullName = profile?.fullName || auth.user.email?.split("@")[0] || "there";
  const firstName = fullName.split(/\s+/)[0] || "there";
  const email = auth.user.email ?? profile?.email ?? "";

  const checklist = [
    { label: "Full name added", done: Boolean(profile?.fullName) },
    { label: "Email confirmed and linked", done: Boolean(email) },
    { label: "Phone number added", done: Boolean(profile?.phone) },
    { label: "Short bio written", done: Boolean(profile?.bio) },
  ];
  const completedCount = checklist.filter((item) => item.done).length;
  const completion = Math.round((completedCount / checklist.length) * 100);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Customer dashboard"
        title={`Good to see you, ${firstName}.`}
        description="Manage your account, keep your details current and see what is coming next on Weitrade."
        actions={
          <ButtonLink href="/customer/profile" variant="secondary">
            <UserRound aria-hidden="true" className="size-4" />
            Edit profile
          </ButtonLink>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
              Profile completeness
            </p>
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
              <UserRound aria-hidden="true" className="size-4" />
            </span>
          </div>
          <p className="mt-3 font-display text-3xl font-extrabold tracking-[-0.04em] text-ink">
            {completion}%
          </p>
          <div
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-muted"
            role="presentation"
          >
            <div
              className="h-full rounded-full bg-brand-600 transition-[width]"
              style={{ width: `${completion}%` }}
            />
          </div>
          <p className="mt-2.5 text-xs text-muted">
            {completedCount} of {checklist.length} profile details complete
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
              Account status
            </p>
            <Badge variant="success" dot>
              Active
            </Badge>
          </div>
          <p className="mt-3 truncate font-display text-lg font-bold tracking-[-0.02em] text-ink">
            {email || "No email on file"}
          </p>
          <p className="mt-1.5 text-xs text-muted">
            Member since {formatDate(profile?.createdAt ?? auth.user.created_at)}
          </p>
        </Card>

        <Card className="p-5 sm:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
              Your roles
            </p>
            <Badge variant="brand">One account</Badge>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {auth.roles.length > 0 ? (
              auth.roles.map((role) => (
                <Badge key={role} variant="outline">
                  {getRoleLabel(role)}
                </Badge>
              ))
            ) : (
              <span className="text-sm text-muted">No roles assigned</span>
            )}
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-muted">
            Use the same account to shop and, after approval, to sell.
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardBody>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.13em] text-accent-700">
                  Orders
                </p>
                <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                  Your recent orders
                </h2>
              </div>
              <Badge variant="outline">Phase 4</Badge>
            </div>

            <EmptyState
              compact
              icon={Package}
              className="mt-5"
              title="No orders yet"
              description="When cart and checkout go live in Phase 4, your orders, delivery updates and receipts will appear here."
              action={
                <ButtonLink href="/search" variant="secondary" size="sm">
                  Explore the marketplace
                </ButtonLink>
              }
            />
          </CardBody>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardBody>
              <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                Finish your profile
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                A complete profile helps sellers and the marketplace reach you.
              </p>
              <ul className="mt-4 space-y-2.5">
                {checklist.map((item) => (
                  <li key={item.label} className="flex items-center gap-2.5 text-sm">
                    <CircleCheck
                      aria-hidden="true"
                      className={
                        item.done
                          ? "size-4.5 shrink-0 text-brand-600"
                          : "size-4.5 shrink-0 text-line-strong"
                      }
                    />
                    <span className={item.done ? "text-ink-soft" : "font-medium text-ink"}>
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
              <ButtonLink
                href="/customer/profile"
                variant="secondary"
                size="sm"
                className="mt-5"
              >
                Update profile
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            </CardBody>
          </Card>

          <Card className="border-accent-200/70 bg-accent-50/60">
            <CardBody>
              <span className="inline-flex size-10 items-center justify-center rounded-xl bg-white text-accent-700 shadow-soft">
                <Store aria-hidden="true" className="size-5" />
              </span>
              <h2 className="mt-3 font-display text-lg font-bold tracking-[-0.02em] text-ink">
                Thinking of selling?
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft/80">
                Your account can become a seller account after review. Apply to
                sell, build your storefront and follow your application in seller
                onboarding.
              </p>
              <ButtonLink
                href="/seller/onboarding"
                variant="secondary"
                size="sm"
                className="mt-4"
              >
                Start seller application
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
