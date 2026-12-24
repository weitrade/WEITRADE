import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  Clock,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AuditTrail } from "@/components/admin/audit-trail";
import { SellerModerationPanel } from "@/components/admin/moderation-decision-panel";
import { SellerReviewHistory } from "@/components/admin/seller-review-history";
import { AdminHeader } from "@/components/admin/workspace";
import {
  SellerStatusBadge,
  getSellerStatusLabel,
} from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { getCategoryDefinition } from "@/config/marketplace";
import { getBrandPalette } from "@/config/shop-theme";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getSellerActionOptions } from "@/lib/admin/options";
import { getAdminSellerDetail } from "@/lib/data/admin";
import type { SellerStatus } from "@/types/domain";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Review seller application"),
  };
}

interface AdminSellerDetailPageProps {
  params: Promise<{ id: string }>;
}

const STATUS_GUIDANCE: Record<
  SellerStatus,
  {
    variant: "info" | "success" | "warning" | "error";
    title: string;
    body: string;
  }
> = {
  draft: {
    variant: "info",
    title: "Draft application - not submitted",
    body: "The applicant saved progress but has not submitted the application. It is not in the review queue, so no moderation decision is needed yet. The applicant can edit, save and submit it from seller onboarding.",
  },
  pending: {
    variant: "info",
    title: "Waiting for a review decision",
    body: "Check the business details and owner information. Approve the application to grant the seller role, request changes or reject it with a written reason so the applicant can correct and resubmit.",
  },
  changes_requested: {
    variant: "warning",
    title: "Changes requested from the applicant",
    body: "The applicant can read your note, update the application and resubmit it for another review. Approve or reject now if no further edits are needed.",
  },
  approved: {
    variant: "success",
    title: "Seller access is active",
    body: "The seller role was granted automatically when this application was approved. The seller can now create shops and submit storefronts for review. Suspend the account if seller access needs to be paused.",
  },
  rejected: {
    variant: "warning",
    title: "Application rejected with a reason",
    body: "The applicant can read your note, correct their business details in seller onboarding and resubmit for another review. They keep normal customer access.",
  },
  suspended: {
    variant: "warning",
    title: "Seller access suspended",
    body: "The seller role was removed by the database trigger while this account is suspended. Their shops are not shown publicly. Re-approve the application to restore seller access.",
  },
};

function safeWebsite(url: string | null) {
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : null;
}

export default async function AdminSellerDetailPage({
  params,
}: AdminSellerDetailPageProps) {
  const localize = translator(await getLocale());

  const { id } = await params;
  const { security } = await requireAdminMfa(`/admin/sellers/${id}`);
  const result = await getAdminSellerDetail(id);

  if (result.error) {
    return (
      <div className="space-y-7">
        <ButtonLink
          href="/admin/sellers"
          variant="ghost"
          size="sm"
          className="-ml-2"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {localize("Back to seller applications")}
        </ButtonLink>
        <Alert
          variant="error"
          title={localize("We could not load this application")}
        >
          {localize(result.error)}
        </Alert>
      </div>
    );
  }

  if (!result.data) notFound();

  const { seller, ownerProfilePhone, notes, audit } = result.data;
  const category = getCategoryDefinition(seller.businessCategory);
  const proposedPalette = getBrandPalette(seller.shopBrandColor);
  const actions = getSellerActionOptions(seller.status);
  const guidance = STATUS_GUIDANCE[seller.status];
  const website = safeWebsite(seller.websiteUrl);
  const location =
    [
      seller.businessAddress,
      seller.sector,
      seller.district,
      seller.city,
      seller.province,
      seller.country,
    ]
      .filter(Boolean)
      .join(", ") || "Not set";
  const coordinates =
    seller.latitude !== null && seller.longitude !== null
      ? `${seller.latitude.toFixed(5)}, ${seller.longitude.toFixed(5)}`
      : "Not set";

  const detailRows = [
    { label: "Business category", value: category?.name ?? "Not set" },
    {
      label: "Business type",
      value: seller.businessType
        ? seller.businessType.replace(/_/g, " ")
        : "Not set",
    },
    { label: "Operating status", value: seller.operatingStatus || "Not set" },
    {
      label: "Registration info",
      value: seller.registrationInfo || "Not provided",
    },
    { label: "Business email", value: seller.businessEmail || "Not set" },
    { label: "Business phone", value: seller.businessPhone || "Not set" },
    { label: "Business address", value: location },
    {
      label: "Address description",
      value: seller.addressDescription || "Not set",
    },
    { label: "Coordinates", value: coordinates },
    { label: "Website", value: seller.websiteUrl || "Not set" },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ButtonLink
          href="/admin/sellers"
          variant="ghost"
          size="sm"
          className="-ml-2"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {localize("Back to seller applications")}
        </ButtonLink>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <CalendarClock aria-hidden="true" className="size-3.5" />
          {localize("Applied")} {localize.date(seller.createdAt)}
        </p>
      </div>

      <AdminHeader
        eyebrow={localize("Seller moderation")}
        title={seller.businessName}
        description={localize.format("Application from {0} · {1}", [
          seller.ownerName,
          seller.ownerEmail,
        ])}
        actions={<SellerStatusBadge status={seller.status} />}
      />

      <Alert variant={guidance.variant} title={localize(guidance.title)}>
        {guidance.body}
      </Alert>

      {!security.security.recentAal2 ? (
        <Alert
          variant="info"
          title={localize(
            "Fresh authenticator code needed for high-risk actions",
          )}
        >
          {localize(
            "Rejecting or suspending this application requires an authenticator code confirmed within the last 15 minutes.",
          )}{" "}
          <Link
            href={`/admin/security?next=${encodeURIComponent(`/admin/sellers/${seller.id}`)}`}
            className="font-semibold underline underline-offset-4"
          >
            {localize("Confirm code in Security & MFA")}
          </Link>
          .
        </Alert>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className="min-w-0 space-y-6">
          <SellerModerationPanel
            targetId={seller.id}
            targetName={seller.businessName}
            statusLabel={getSellerStatusLabel(seller.status)}
            actions={actions}
          />

          <Card className="min-w-0 overflow-hidden rounded-panel">
            <CardBody className="space-y-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <Mail aria-hidden="true" className="size-4" />
                </span>
                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                  {localize("Business profile")}
                </h2>
              </div>

              <div>
                <h3 className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
                  {localize("About the business")}
                </h3>
                <p className="mt-2 whitespace-pre-line break-words rounded-2xl border border-line bg-surface-muted/40 px-4 py-3.5 text-sm leading-relaxed text-ink-soft">
                  {seller.businessDescription ||
                    localize("No business description has been provided yet.")}
                </p>
              </div>

              <dl className="grid rounded-card bg-brand-50/50 p-4 gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-2">
                {detailRows.map((row) => (
                  <div key={row.label} className="min-w-0">
                    <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                      {localize(row.label)}
                    </dt>
                    <dd className="mt-1 break-words text-sm text-ink-soft">
                      {row.label === "Business email" &&
                      seller.businessEmail ? (
                        <a
                          href={`mailto:${seller.businessEmail}`}
                          className="inline-flex items-center gap-1.5 font-medium text-brand-700 underline-offset-4 hover:underline"
                        >
                          <Mail
                            aria-hidden="true"
                            className="size-3.5 shrink-0"
                          />
                          {seller.businessEmail}
                        </a>
                      ) : row.label === "Website" && website ? (
                        <a
                          href={website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-medium text-brand-700 underline-offset-4 hover:underline"
                        >
                          <Globe
                            aria-hidden="true"
                            className="size-3.5 shrink-0"
                          />
                          {seller.websiteUrl}
                          <ArrowUpRight
                            aria-hidden="true"
                            className="size-3 shrink-0"
                          />
                        </a>
                      ) : (
                        row.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>

              {seller.latitude !== null && seller.longitude !== null ? (
                <p className="flex items-center gap-1.5 text-xs text-muted">
                  <MapPin
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-accent-600"
                  />
                  {localize("Map coordinates on file:")} {coordinates}.
                </p>
              ) : null}
            </CardBody>
          </Card>

          <Card className="overflow-hidden">
            {seller.shopCoverUrl ? (
              <div className="relative h-36 overflow-hidden bg-surface-muted sm:h-44">
                <Image
                  src={seller.shopCoverUrl}
                  alt={localize.format("{0} proposed cover", [
                    seller.shopName ?? seller.businessName,
                  ])}
                  fill
                  unoptimized
                  sizes="(min-width: 1024px) 60vw, 100vw"
                  className="object-cover"
                />
              </div>
            ) : null}
            <CardBody className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {seller.shopLogoUrl ? (
                    <Image
                      src={seller.shopLogoUrl}
                      alt={localize.format("{0} proposed logo", [
                        seller.shopName ?? seller.businessName,
                      ])}
                      width={48}
                      height={48}
                      unoptimized
                      className="size-12 rounded-xl border border-line object-cover"
                    />
                  ) : null}
                  <div>
                    <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                      {localize("Proposed storefront")}
                    </h2>
                    <p className="text-xs text-muted">
                      {seller.shopSlug
                        ? localize.format("/shop/{0}", [seller.shopSlug])
                        : localize("No shop address proposed yet")}
                    </p>
                  </div>
                </div>
                <Badge variant="outline">
                  <span
                    aria-hidden="true"
                    className="mr-1.5 inline-block size-2.5 rounded-full"
                    style={{ backgroundColor: proposedPalette.primary }}
                  />
                  {localize(proposedPalette.label)}
                </Badge>
              </div>
              {seller.shopDescription ? (
                <p className="whitespace-pre-line break-words rounded-2xl border border-line bg-surface-muted/40 px-4 py-3 text-sm leading-relaxed text-ink-soft">
                  {seller.shopDescription}
                </p>
              ) : null}
              <dl className="grid rounded-card bg-brand-50/50 p-4 gap-x-6 gap-y-3 border-t border-line pt-4 sm:grid-cols-2">
                <div>
                  <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Proposed shop name")}
                  </dt>
                  <dd className="mt-1 text-sm text-ink-soft">
                    {seller.shopName || localize("Not set")}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Opening hours")}
                  </dt>
                  <dd className="mt-1 text-sm text-ink-soft">
                    {seller.shopOpeningHours || localize("Not set")}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Shop contact email")}
                  </dt>
                  <dd className="mt-1 break-words text-sm text-ink-soft">
                    {seller.shopContactEmail || localize("Not set")}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Shop contact phone")}
                  </dt>
                  <dd className="mt-1 text-sm text-ink-soft">
                    {seller.shopContactPhone || localize("Not set")}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Seller agreement accepted")}
                  </dt>
                  <dd className="mt-1 text-sm text-ink-soft">
                    {seller.termsAcceptedAt
                      ? localize.date(seller.termsAcceptedAt)
                      : localize("Not accepted")}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Submitted")}
                  </dt>
                  <dd className="mt-1 text-sm text-ink-soft">
                    {seller.submittedAt
                      ? localize.date(seller.submittedAt)
                      : localize("Draft (not submitted)")}
                  </dd>
                </div>
              </dl>
            </CardBody>
          </Card>

          <Card className="min-w-0 overflow-hidden rounded-panel">
            <CardBody>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <UserRound aria-hidden="true" className="size-4" />
                </span>
                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                  {localize("Owner account")}
                </h2>
              </div>

              <dl className="mt-4 grid rounded-card bg-brand-50/50 p-4 gap-x-6 gap-y-4 sm:grid-cols-2">
                <div>
                  <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Applicant")}
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-ink">
                    {seller.ownerName}
                  </dd>
                  <dd className="mt-0.5 break-all text-xs text-muted">
                    {seller.ownerEmail}
                  </dd>
                  {ownerProfilePhone ? (
                    <dd className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                      <Phone aria-hidden="true" className="size-3 shrink-0" />
                      {localize("Profile phone:")} {ownerProfilePhone}
                    </dd>
                  ) : null}
                </div>
                <div>
                  <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Role handling")}
                  </dt>
                  <dd className="mt-1 text-sm leading-relaxed text-ink-soft">
                    {localize(
                      "Approving this application grants the seller role automatically; rejecting or suspending removes it. Role changes are performed only by database triggers, never by the browser.",
                    )}
                  </dd>
                </div>
              </dl>
            </CardBody>
          </Card>

          <Card className="bg-surface-muted/40">
            <CardBody>
              <div className="flex flex-wrap items-start gap-3">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <ShieldCheck aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                    {localize("Reviewer checklist")}
                  </h2>
                  <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-soft">
                    <li className="flex items-start gap-2">
                      <ShieldCheck
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-brand-700"
                      />
                      <span>
                        {localize(
                          "Confirm the business name, category and contact details look genuine and consistent.",
                        )}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <MessageCircle
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-brand-700"
                      />
                      <span>
                        {localize(
                          "Every rejection or suspension includes a written reason the applicant can read and act on.",
                        )}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Clock
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-accent-600"
                      />
                      <span>
                        {localize(
                          "Approved sellers can create shops, which require a separate shop review before customers can see them.",
                        )}
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>

        <aside className="min-w-0 space-y-6">
          <Card className="min-w-0 overflow-hidden rounded-panel">
            <CardBody>
              <SellerReviewHistory
                notes={notes}
                title={localize("Moderation notes")}
              />
            </CardBody>
          </Card>

          <Card className="min-w-0 overflow-hidden rounded-panel">
            <CardBody>
              <AuditTrail entries={audit} title={localize("Audit log")} />
            </CardBody>
          </Card>

          <Card className="bg-surface-muted/40">
            <CardBody className="space-y-2.5 text-xs leading-relaxed text-muted">
              <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-soft">
                <Clock aria-hidden="true" className="size-4 text-brand-700" />
                {localize("Timeline")}
              </p>
              <p className="flex flex-wrap items-center gap-2">
                <CalendarClock
                  aria-hidden="true"
                  className="size-3.5 shrink-0"
                />
                {localize("Created")} {localize.date(seller.createdAt)}
              </p>
              <p className="flex flex-wrap items-center gap-2">
                <CalendarClock
                  aria-hidden="true"
                  className="size-3.5 shrink-0"
                />
                {localize("Updated")} {localize.date(seller.updatedAt)}
              </p>
              <p className="flex flex-wrap items-center gap-2">
                <CalendarClock
                  aria-hidden="true"
                  className="size-3.5 shrink-0"
                />
                {localize("Last reviewed")}{" "}
                {seller.reviewedAt
                  ? localize.date(seller.reviewedAt)
                  : localize("not yet")}
              </p>
              <Link
                href={`/admin/shops?status=approved`}
                className="mt-1 inline-flex items-center gap-1.5 font-semibold text-brand-700 underline-offset-4 hover:underline"
              >
                {localize("Browse shops")}
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </Link>
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}
