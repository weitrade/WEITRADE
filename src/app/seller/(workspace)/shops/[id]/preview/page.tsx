import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { getEntitlements } from "@/lib/data/entitlements";
import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight, Eye, Pencil } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SellerHeader } from "@/components/seller/workspace";
import { ShopStatusBadge } from "@/components/shared/status-badge";
import { ShopReviewHistory } from "@/components/seller/shop-review-history";
import { StorefrontView } from "@/components/storefront/storefront-view";
import { Alert } from "@/components/ui/alert";
import { ButtonLink, buttonStyles } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { getManagedShopById } from "@/lib/data/shops";
import { cn } from "@/lib/utils";
import { PUBLIC_SHOP_STATUSES } from "@/types/domain";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Storefront preview"),
  };
}

interface ShopPreviewPageProps {
  params: Promise<{ id: string }>;
}

export default async function ShopPreviewPage({
  params,
}: ShopPreviewPageProps) {
  const localize = translator(await getLocale());

  await requireRole(["seller"], "/seller/shops");
  const { id } = await params;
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
  const isLive = PUBLIC_SHOP_STATUSES.includes(shop.status);

  return (
    <div className="space-y-7">
      <div>
        <ButtonLink
          href={`/seller/shops/${shop.id}/edit`}
          variant="ghost"
          size="sm"
          className="-ml-2"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {localize("Back to shop details")}
        </ButtonLink>
      </div>

      <SellerHeader
        eyebrow={localize("Storefront preview")}
        title={shop.name}
        description={localize(
          "This is exactly how your storefront is built from the details you saved. Published products appear here only after the shop is approved or active and at least one product is published; nothing is invented.",
        )}
        actions={
          <>
            <ShopStatusBadge status={shop.status} />
            <ButtonLink
              href={`/seller/shops/${shop.id}/edit`}
              variant="secondary"
              size="sm"
            >
              <Pencil aria-hidden="true" className="size-3.5" />
              <Translation id="Edit shop" />
            </ButtonLink>
            {isLive ? (
              <Link
                href={`/shop/${shop.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonStyles({ variant: "primary", size: "sm" }))}
              >
                <Translation id="Open public page" />
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </Link>
            ) : (
              <ButtonLink href="/seller/shops" variant="ghost" size="sm">
                <Translation id="All my shops" />
              </ButtonLink>
            )}
          </>
        }
      />

      <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface-muted/50 px-4 py-3 text-xs leading-relaxed text-muted">
        <Eye aria-hidden="true" className="size-4 shrink-0 text-accent-600" />
        <p>
          {localize("Previewing as a shop member.")}{" "}
          {isLive
            ? localize(
                "This shop is approved or active, so customers see the same page at its public address.",
              )
            : localize(
                "Customers cannot see this page yet — it stays private until an administrator approves and activates the shop.",
              )}
        </p>
      </div>

      <div className="overflow-hidden rounded-panel border border-line bg-white shadow-soft">
        <div className="bg-brand-950 px-5 py-3 text-sm font-semibold text-gold-300">
          {localize("Storefront preview")}
        </div>
        <StorefrontView
          mode="preview"
          shop={{
            id: shop.id,
            name: shop.name,
            slug: shop.slug,
            description: shop.description,
            category: shop.category,
            brandColor: shop.brandColor,
            fontFamily: (await getEntitlements(shop.id))?.premium
              ? shop.fontFamily
              : "manrope",
            openingHours: shop.openingHours,
            logoUrl: shop.logoUrl,
            coverImageUrl: shop.coverImageUrl,
            status: shop.status,
            addressLine: shop.addressLine,
            city: shop.city,
            district: shop.district,
            country: shop.country,
            currency: shop.currency,
            settings: (await getEntitlements(shop.id))?.premium
              ? shop.settings
              : undefined,
            contactEmail: shop.contactEmail,
            contactPhone: shop.contactPhone,
            contactWhatsapp: shop.contactWhatsapp,
            websiteUrl: shop.websiteUrl,
          }}
        />
      </div>

      <Card className="bg-surface-muted/40">
        <CardBody>
          <ShopReviewHistory
            notes={notes}
            title={localize("Moderation history")}
            limit={8}
          />
        </CardBody>
      </Card>
    </div>
  );
}
