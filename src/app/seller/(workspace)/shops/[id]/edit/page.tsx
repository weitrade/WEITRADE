import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { getEntitlements } from "@/lib/data/entitlements";
import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  Eye,
  MapPin,
  Palette,
  Store,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SellerHeader } from "@/components/seller/workspace";
import { ShopStatusBadge } from "@/components/shared/status-badge";
import { ShopReviewHistory } from "@/components/seller/shop-review-history";
import { ShopForm, type ShopFormValues } from "@/components/seller/shop-form";
import { Alert } from "@/components/ui/alert";
import { ButtonLink, buttonStyles } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { getBrandPalette } from "@/config/shop-theme";
import { getCategoryDefinition } from "@/config/marketplace";
import { requireRole } from "@/lib/auth/guards";
import { getManagedShopById } from "@/lib/data/shops";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";
import type { ManagedShop, ShopStatus } from "@/types/domain";
import { SUBMITTABLE_SHOP_STATUSES } from "@/types/domain";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Edit shop"),
  };
}

interface EditShopPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const NOTICES: Record<
  string,
  { variant: "success" | "warning"; title: string; body: string }
> = {
  draft: {
    variant: "success",
    title: "Draft saved",
    body: "Your shop is saved as a draft and stays private to you, your team and administrators until you submit it and it is approved.",
  },
  saved: {
    variant: "success",
    title: "Shop changes saved",
    body: "Your storefront details have been updated. Submit the shop for review when you are ready for it to go live.",
  },
  submitted: {
    variant: "success",
    title: "Shop submitted for review",
    body: "A marketplace administrator will check your storefront. You will see their decision and any note on this page. The shop stays private until it is approved and active.",
  },
  submit_failed: {
    variant: "warning",
    title: "Saved, but not yet submitted",
    body: "Your shop details were saved, but the submission for review did not go through. Use “Submit for review” below to try again.",
  },
};

function shopFormDefaults(shop: ManagedShop): ShopFormValues {
  return {
    name: shop.name,
    slug: shop.slug,
    description: shop.description ?? "",
    category: shop.category ?? "",
    brandColor: shop.brandColor,
    fontFamily: shop.fontFamily,
    openingHours: shop.openingHours ?? "",
    addressLine: shop.addressLine ?? "",
    city: shop.city ?? "",
    country: shop.country || "RW",
    district: shop.district ?? "",
    latitude: shop.latitude === null ? "" : String(shop.latitude),
    longitude: shop.longitude === null ? "" : String(shop.longitude),
    contactEmail: shop.contactEmail ?? "",
    contactPhone: shop.contactPhone ?? "",
    contactWhatsapp: shop.contactWhatsapp ?? "",
    websiteUrl: shop.websiteUrl ?? "",
    logoUrl: shop.logoUrl ?? "",
    coverImageUrl: shop.coverImageUrl ?? "",
  };
}

function editLockMessage(status: ShopStatus): { title: string; body: string } {
  switch (status) {
    case "pending_review":
      return {
        title: "This shop is in the review queue",
        body: "An administrator is checking your submission. Editing reopens if they request changes or reject the shop; you can keep previewing it privately in the meantime.",
      };
    case "approved":
      return {
        title: "This shop has been approved",
        body: "An administrator approved this storefront, and it is waiting to be activated and made visible to customers. Contact the marketplace team if something needs to change before it goes live.",
      };
    case "active":
      return {
        title: "This shop is live",
        body: "Customers can find and visit this storefront. Contact the marketplace team if you need to change its details; an administrator can request changes or pause the shop.",
      };
    case "suspended":
      return {
        title: "This shop is suspended",
        body: "The shop is hidden from customers while an administrator reviews it. Read the review history below, and the marketplace team will reopen it when the issue is resolved.",
      };
    case "closed":
      return {
        title: "This shop is closed",
        body: "A closed shop is no longer visible to customers. Contact the marketplace team if you would like it reviewed for reopening.",
      };
    default:
      return {
        title: "This shop cannot be edited right now",
        body: "Contact the marketplace team if you need to change this storefront.",
      };
  }
}

export default async function EditShopPage({
  params,
  searchParams,
}: EditShopPageProps) {
  const localize = translator(await getLocale());

  const auth = await requireRole(["seller"], "/seller/shops");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const result = await getManagedShopById(id);

  if (result.error) {
    return (
      <div className="space-y-7">
        <ButtonLink
          href="/seller/shops"
          variant="ghost"
          size="sm"
          className="-ml-2"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {localize("Back to my shops")}
        </ButtonLink>
        <Alert variant="error" title={localize("We could not load this shop")}>
          {localize(result.error)}
        </Alert>
      </div>
    );
  }

  if (!result.data) notFound();

  const { shop, notes } = result.data;
  const isEditable = SUBMITTABLE_SHOP_STATUSES.includes(shop.status);
  const isLive = shop.status === "approved" || shop.status === "active";
  const configured = Boolean(getPublicSupabaseConfig());
  const noticeKey = typeof query.notice === "string" ? query.notice : null;
  const notice = noticeKey ? NOTICES[noticeKey] : null;
  const latestNote = notes[0] ?? null;
  const palette = getBrandPalette(shop.brandColor);
  const category = getCategoryDefinition(shop.category);
  const lockMessage = isEditable ? null : editLockMessage(shop.status);

  return (
    <div className="space-y-7">
      <div>
        <ButtonLink
          href="/seller/shops"
          variant="ghost"
          size="sm"
          className="-ml-2"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {localize("Back to my shops")}
        </ButtonLink>
      </div>

      <SellerHeader
        eyebrow={localize("Storefront builder")}
        title={
          isEditable ? localize.format("Edit {0}", [shop.name]) : shop.name
        }
        description={
          isEditable
            ? localize(
                "Update your storefront details, brand look and contact information. Saving never changes your shop's review status; use Submit for review when the shop is ready.",
              )
            : localize(
                "Review this shop's details, status and moderation history. Customer-facing changes are handled through the marketplace review team while the shop is in this state.",
              )
        }
        actions={
          <>
            <span className="inline-flex items-center gap-2">
              <ShopStatusBadge status={shop.status} />
            </span>
            <ButtonLink
              href={`/seller/shops/${shop.id}/preview`}
              variant="secondary"
              size="sm"
            >
              <Eye aria-hidden="true" className="size-4" />
              <Translation id="Preview" />
            </ButtonLink>
            {isLive ? (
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

      {notice ? (
        <Alert variant={notice.variant} title={localize(notice.title)}>
          {notice.body}
        </Alert>
      ) : null}

      {isEditable ? (
        <>
          {latestNote &&
          (shop.status === "changes_requested" ||
            shop.status === "rejected") ? (
            <Alert
              variant="warning"
              title={
                shop.status === "changes_requested"
                  ? localize("The reviewer requested changes")
                  : localize("The shop was not approved as submitted")
              }
            >
              <span className="block whitespace-pre-line">
                {latestNote.note ||
                  localize(
                    "No written note was left. Update your shop and resubmit for review.",
                  )}
              </span>
              <span className="mt-1 block text-xs opacity-80">
                {latestNote.createdByName || localize("Weitrade review team")} ·{" "}
                {localize.date(latestNote.createdAt, {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </Alert>
          ) : null}

          <ShopForm
            premium={
              configured && Boolean((await getEntitlements(shop.id))?.premium)
            }
            mode="edit"
            shopId={shop.id}
            currency={shop.currency}
            settings={shop.settings}
            defaults={shopFormDefaults(shop)}
            configured={configured}
          />

          <Card className="bg-surface-muted/40">
            <CardBody>
              <ShopReviewHistory notes={notes} />
            </CardBody>
          </Card>
        </>
      ) : (
        <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <div className="space-y-6">
            {lockMessage ? (
              <Alert
                variant={shop.status === "suspended" ? "warning" : "info"}
                title={localize(lockMessage.title)}
              >
                {lockMessage.body}
              </Alert>
            ) : null}

            <Card>
              <CardBody>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                    {localize("Storefront details")}
                  </h2>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.6875rem] font-semibold"
                    style={{
                      borderColor: palette.border,
                      backgroundColor: palette.soft,
                      color: palette.onSoft,
                    }}
                  >
                    <Palette aria-hidden="true" className="size-3.5" />
                    {localize(palette.label)}
                  </span>
                </div>

                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                  {shop.description ||
                    localize("No shop story has been added yet.")}
                </p>

                <dl className="mt-5 grid gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-2">
                  {[
                    { label: "Public address", value: `/shop/${shop.slug}` },
                    { label: "Category", value: category?.name ?? "Not set" },
                    {
                      label: "Location",
                      value:
                        [
                          shop.addressLine,
                          shop.district,
                          shop.city,
                          shop.country,
                        ]
                          .filter(Boolean)
                          .join(", ") || "Not set",
                    },
                    {
                      label: "Opening hours",
                      value: shop.openingHours || "Not set",
                    },
                    {
                      label: "Contact email",
                      value: shop.contactEmail || "Not set",
                    },
                    {
                      label: "Contact phone",
                      value: shop.contactPhone || "Not set",
                    },
                    {
                      label: "WhatsApp",
                      value: shop.contactWhatsapp || "Not set",
                    },
                    { label: "Website", value: shop.websiteUrl || "Not set" },
                    {
                      label: "Submitted for review",
                      value: shop.submittedAt
                        ? localize.date(shop.submittedAt)
                        : "Not submitted yet",
                    },
                    {
                      label: "Last reviewed",
                      value: shop.reviewedAt
                        ? localize.date(shop.reviewedAt)
                        : "Not reviewed yet",
                    },
                  ].map((item) => (
                    <div key={item.label} className="min-w-0">
                      <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                        {localize(item.label)}
                      </dt>
                      <dd className="mt-1 break-words text-sm text-ink-soft">
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardBody>
            </Card>
          </div>

          <aside className="space-y-5">
            <Card>
              <CardBody>
                <ShopReviewHistory notes={notes} limit={8} />
              </CardBody>
            </Card>

            <Card className="bg-surface-muted/40">
              <CardBody className="space-y-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Store aria-hidden="true" className="size-4 text-brand-700" />
                  {localize("Shop shortcuts")}
                </p>
                <p className="flex items-center gap-2 text-xs text-muted">
                  <MapPin aria-hidden="true" className="size-3.5" />
                  {[shop.district, shop.city].filter(Boolean).join(", ") ||
                    shop.country}
                </p>
                <p className="flex items-center gap-2 text-xs text-muted">
                  <Clock aria-hidden="true" className="size-3.5" />
                  {localize("Updated")} {localize.date(shop.updatedAt)}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <ButtonLink
                    href={`/seller/shops/${shop.id}/preview`}
                    size="sm"
                  >
                    <Eye aria-hidden="true" className="size-3.5" />
                    {localize("Preview storefront")}
                  </ButtonLink>
                  <ButtonLink
                    href="/seller/shops"
                    variant="secondary"
                    size="sm"
                  >
                    {localize("All my shops")}
                  </ButtonLink>
                </div>
                <p className="pt-1 text-xs leading-relaxed text-muted">
                  {localize("Signed in as")}{" "}
                  {auth.user.email ?? localize("your seller account")}
                  {localize(
                    ". Only shop members and administrators can see this page.",
                  )}
                </p>
              </CardBody>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
