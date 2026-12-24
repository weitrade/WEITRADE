import { T as Translation } from "@/components/preferences";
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
  Palette,
  Phone,
  ShieldCheck,
  Store,
  UserRound,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AuditTrail } from "@/components/admin/audit-trail";
import { ShopModerationPanel } from "@/components/admin/moderation-decision-panel";
import { AdminHeader } from "@/components/admin/workspace";
import {
  ShopStatusBadge,
  getShopStatusLabel,
} from "@/components/shared/status-badge";
import { ShopReviewHistory } from "@/components/seller/shop-review-history";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink, buttonStyles } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { getCategoryDefinition } from "@/config/marketplace";
import { getBrandPalette } from "@/config/shop-theme";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminShopDetail } from "@/lib/data/admin";
import { getShopActionOptions } from "@/lib/admin/options";
import { cn } from "@/lib/utils";
import { PUBLIC_SHOP_STATUSES, type ShopStatus } from "@/types/domain";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Review shop"),
  };
}

interface AdminShopDetailPageProps {
  params: Promise<{ id: string }>;
}

const STATUS_GUIDANCE: Partial<
  Record<
    ShopStatus,
    {
      variant: "info" | "success" | "warning" | "error";
      title: string;
      body: string;
    }
  >
> = {
  draft: {
    variant: "info",
    title: "Private draft — not submitted yet",
    body: "The seller is still preparing this shop. It is not visible to customers and has no review decisions to make until the seller submits it for review.",
  },
  pending_review: {
    variant: "info",
    title: "Waiting for a review decision",
    body: "Check the shop details, media and contact information, then approve, request changes or reject the submission. Requesting changes or rejecting requires a written reason for the seller.",
  },
  changes_requested: {
    variant: "warning",
    title: "Changes were requested from the seller",
    body: "The shop stays private while the seller revises it. When they resubmit, it returns to the review queue. You can approve or reject it now if no further edits are needed.",
  },
  approved: {
    variant: "success",
    title: "Approved and ready to go live",
    body: "The seller has been approved. Activate the shop to make its storefront visible to customers, or request changes, suspend or close it if needed.",
  },
  active: {
    variant: "success",
    title: "Live on the marketplace",
    body: "Customers can find and visit this storefront at its public address. Suspend it to hide it while reviewing an issue, or close it permanently. No catalogue, products or orders exist yet in Phase 2.",
  },
  rejected: {
    variant: "warning",
    title: "Rejected with a reason",
    body: "The seller can read your note, correct the shop details and resubmit it for another review. The shop stays private in the meantime.",
  },
  suspended: {
    variant: "warning",
    title: "Suspended and hidden from customers",
    body: "The shop is not visible publicly while suspended. Read the review history, then activate or re-approve it when the issue is resolved, or close it.",
  },
  closed: {
    variant: "warning",
    title: "Closed permanently",
    body: "This shop is no longer visible to customers. Re-approve it only if the shop should be eligible to reopen after review.",
  },
};

function safeWebsite(url: string | null) {
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : null;
}

export default async function AdminShopDetailPage({
  params,
}: AdminShopDetailPageProps) {
  const localize = translator(await getLocale());

  const { id } = await params;
  const { security } = await requireAdminMfa(`/admin/shops/${id}`);
  const result = await getAdminShopDetail(id);

  if (result.error) {
    return (
      <div className="space-y-7">
        <ButtonLink
          href="/admin/shops"
          variant="ghost"
          size="sm"
          className="-ml-2"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {localize("Back to shops")}
        </ButtonLink>
        <Alert variant="error" title={localize("We could not load this shop")}>
          {localize(result.error)}
        </Alert>
      </div>
    );
  }

  if (!result.data) notFound();

  const { shop, notes, audit } = result.data;
  const isPublic = PUBLIC_SHOP_STATUSES.includes(shop.status);
  const palette = getBrandPalette(shop.brandColor);
  const category = getCategoryDefinition(shop.category);
  const actions = getShopActionOptions(shop.status);
  const guidance = STATUS_GUIDANCE[shop.status];
  const website = safeWebsite(shop.websiteUrl);
  const location =
    [shop.addressLine, shop.district, shop.city, shop.country]
      .filter(Boolean)
      .join(", ") || "Not set";
  const shortLocation =
    [shop.district, shop.city].filter(Boolean).join(", ") || shop.country;
  const coordinates =
    shop.latitude !== null && shop.longitude !== null
      ? `${shop.latitude.toFixed(5)}, ${shop.longitude.toFixed(5)}`
      : "Not set";

  const detailRows = [
    { label: "Category", value: category?.name ?? "Not set" },
    { label: "Brand colour", value: `${palette.label} palette` },
    { label: "Location", value: location },
    { label: "Coordinates", value: coordinates },
    { label: "Opening hours", value: shop.openingHours || "Not set" },
    { label: "Contact email", value: shop.contactEmail || "Not set" },
    { label: "Contact phone", value: shop.contactPhone || "Not set" },
    { label: "WhatsApp", value: shop.contactWhatsapp || "Not set" },
    { label: "Website", value: shop.websiteUrl || "Not set" },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ButtonLink
          href="/admin/shops"
          variant="ghost"
          size="sm"
          className="-ml-2"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {localize("Back to shops")}
        </ButtonLink>
        {shop.submittedAt ? (
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <CalendarClock aria-hidden="true" className="size-3.5" />
            {localize("Submitted")} {localize.date(shop.submittedAt)}
          </p>
        ) : null}
      </div>

      <AdminHeader
        eyebrow={localize("Shop moderation")}
        title={shop.name}
        description={localize.format("Storefront at /shop/{0} · {1}", [
          shop.slug,
          shortLocation,
        ])}
        actions={
          <>
            <ShopStatusBadge status={shop.status} />
            {isPublic ? (
              <Link
                href={`/shop/${shop.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonStyles({ variant: "secondary", size: "sm" }),
                )}
              >
                <Translation id="Public page" />
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </Link>
            ) : null}
          </>
        }
      />

      {guidance ? (
        <Alert variant={guidance.variant} title={localize(guidance.title)}>
          {guidance.body}
        </Alert>
      ) : null}

      {!security.security.recentAal2 ? (
        <Alert
          variant="info"
          title={localize(
            "Fresh authenticator code needed for high-risk actions",
          )}
        >
          {localize(
            "Rejecting, suspending or closing this shop requires an authenticator code confirmed within the last 15 minutes.",
          )}{" "}
          <Link
            href={`/admin/security?next=${encodeURIComponent(`/admin/shops/${shop.id}`)}`}
            className="font-semibold underline underline-offset-4"
          >
            {localize("Confirm code in Security & MFA")}
          </Link>
          .
        </Alert>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className="min-w-0 space-y-6">
          <Card className="overflow-hidden">
            <div
              className="relative h-36 overflow-hidden sm:h-44"
              style={{ backgroundColor: palette.soft }}
            >
              {shop.coverImageUrl ? (
                <Image
                  src={shop.coverImageUrl}
                  alt={localize.format("{0} cover", [shop.name])}
                  fill
                  unoptimized
                  sizes="(min-width: 1024px) 60vw, 100vw"
                  className="object-cover"
                />
              ) : (
                <>
                  <div
                    aria-hidden="true"
                    className="dot-grid absolute inset-0 opacity-40"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute -right-10 -top-16 size-44 rounded-full border"
                    style={{ borderColor: palette.border }}
                  />
                </>
              )}
              <div className="absolute left-4 top-4">
                <Badge variant="neutral" className="bg-white/85 backdrop-blur">
                  {localize(palette.label)}
                </Badge>
              </div>
              {category ? (
                <span
                  className="absolute right-4 top-4 inline-flex items-center rounded-full border px-2.5 py-1 text-[0.625rem] font-semibold uppercase tracking-[0.07em] backdrop-blur"
                  style={{
                    borderColor: palette.border,
                    backgroundColor: "rgba(255,255,255,0.85)",
                    color: palette.deep,
                  }}
                >
                  {localize(category.name)}
                </span>
              ) : null}
            </div>

            <CardBody className="space-y-5">
              <div className="flex items-start gap-3">
                {shop.logoUrl ? (
                  <Image
                    src={shop.logoUrl}
                    alt={localize.format("{0} logo", [shop.name])}
                    width={56}
                    height={56}
                    unoptimized
                    className="size-14 shrink-0 rounded-2xl border border-line bg-surface object-cover"
                  />
                ) : (
                  <span
                    className="flex size-14 shrink-0 items-center justify-center rounded-2xl font-display text-base font-extrabold text-white"
                    style={{ backgroundColor: palette.primary }}
                  >
                    {shop.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-ink">
                    {shop.name}
                  </h2>
                  <p className="mt-0.5 truncate text-sm text-muted">
                    {localize("/shop/")}
                    {shop.slug}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {localize("Updated")} {localize.date(shop.updatedAt)}
                    {shop.reviewedAt
                      ? localize.format(" · Last reviewed {0}", [
                          localize.date(shop.reviewedAt),
                        ])
                      : localize(" · Not reviewed yet")}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
                  {localize("Shop story")}
                </h3>
                <p className="mt-2 whitespace-pre-line break-words rounded-2xl border border-line bg-surface-muted/40 px-4 py-3.5 text-sm leading-relaxed text-ink-soft">
                  {shop.description ||
                    localize("No shop description has been written yet.")}
                </p>
              </div>

              <dl className="grid rounded-card bg-brand-50/50 p-4 gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-2">
                {detailRows.map((row) => (
                  <div key={row.label} className="min-w-0">
                    <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                      {localize(row.label)}
                    </dt>
                    <dd className="mt-1 whitespace-pre-line break-words text-sm text-ink-soft">
                      {row.label === "Website" && website ? (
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
                          {shop.websiteUrl}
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

              {shop.latitude !== null && shop.longitude !== null ? (
                <p className="flex items-center gap-1.5 text-xs text-muted">
                  <MapPin
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-accent-600"
                  />
                  {localize("Map coordinates on file:")} {coordinates}
                  {localize(
                    ". Map embeds arrive with storefront discovery improvements.",
                  )}
                </p>
              ) : null}
            </CardBody>
          </Card>

          <Card className="min-w-0 overflow-hidden rounded-panel">
            <CardBody>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <UserRound aria-hidden="true" className="size-4" />
                </span>
                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                  {localize("Shop owner")}
                </h2>
              </div>
              <dl className="mt-4 grid rounded-card bg-brand-50/50 p-4 gap-x-6 gap-y-4 sm:grid-cols-2">
                <div>
                  <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Owner account")}
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-ink">
                    {shop.ownerName}
                  </dd>
                  <dd className="mt-0.5 break-all text-xs text-muted">
                    {shop.ownerEmail}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Membership")}
                  </dt>
                  <dd className="mt-1 text-sm text-ink-soft">
                    {localize(
                      "Owner and any delegated shop members can edit the storefront until the shop is live or locked by moderation.",
                    )}
                  </dd>
                </div>
              </dl>
            </CardBody>
          </Card>

          <ShopModerationPanel
            targetId={shop.id}
            targetName={shop.name}
            statusLabel={getShopStatusLabel(shop.status)}
            actions={actions}
          />

          <Card className="bg-surface-muted/40">
            <CardBody>
              <div className="flex flex-wrap items-start gap-3">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <ShieldCheck aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                    {localize("Safety notes for reviewers")}
                  </h2>
                  <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-soft">
                    <li className="flex items-start gap-2">
                      <Store
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-brand-700"
                      />
                      <span>
                        {localize(
                          "Only approve shops with genuine business details and clear contact information. Images must come from the Weitrade shop-assets bucket.",
                        )}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Palette
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-accent-600"
                      />
                      <span>
                        {localize(
                          "Brand colour is limited to the approved palette and cannot inject custom styles.",
                        )}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Mail
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-brand-700"
                      />
                      <span>
                        {localize(
                          "Requesting changes, rejecting or suspending always requires a note so the seller knows what to do next.",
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
              <ShopReviewHistory
                notes={notes}
                title={localize("Review history")}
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
                {localize("Created")} {localize.date(shop.createdAt)}
              </p>
              <p className="flex flex-wrap items-center gap-2">
                <CalendarClock
                  aria-hidden="true"
                  className="size-3.5 shrink-0"
                />
                {localize("Submitted")}{" "}
                {shop.submittedAt
                  ? localize.date(shop.submittedAt)
                  : localize("not yet")}
              </p>
              <p className="flex flex-wrap items-center gap-2">
                <CalendarClock
                  aria-hidden="true"
                  className="size-3.5 shrink-0"
                />
                {localize("Last reviewed")}{" "}
                {shop.reviewedAt
                  ? localize.date(shop.reviewedAt)
                  : localize("not yet")}
              </p>
              <p className="flex flex-wrap items-center gap-2">
                <Phone aria-hidden="true" className="size-3.5 shrink-0" />
                {shop.contactPhone || localize("No contact phone on file")}
              </p>
              <p className="flex flex-wrap items-center gap-2">
                <MessageCircle
                  aria-hidden="true"
                  className="size-3.5 shrink-0"
                />
                {shop.contactWhatsapp || localize("No WhatsApp number on file")}
              </p>
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}
