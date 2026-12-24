import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight, Eye, Pencil } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/shared/page-header";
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

export const metadata: Metadata = {
  title: "Storefront preview",
};

interface ShopPreviewPageProps {
  params: Promise<{ id: string }>;
}

export default async function ShopPreviewPage({ params }: ShopPreviewPageProps) {
  await requireRole(["seller"], "/seller/shops");
  const { id } = await params;
  const result = await getManagedShopById(id);

  if (result.error) {
    return (
      <div className="space-y-7">
        <ButtonLink href="/seller/shops" variant="ghost" size="sm" className="-ml-2">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to my shops
        </ButtonLink>
        <Alert variant="error" title="We could not load this shop">
          {result.error}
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
        <ButtonLink href={`/seller/shops/${shop.id}/edit`} variant="ghost" size="sm" className="-ml-2">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to shop details
        </ButtonLink>
      </div>

      <PageHeader
        eyebrow="Storefront preview"
        title={shop.name}
        description="This is exactly how your storefront is built from the details you saved. Published products appear here only after the shop is approved or active and at least one product is published; nothing is invented."
        actions={
          <>
            <ShopStatusBadge status={shop.status} />
            <ButtonLink href={`/seller/shops/${shop.id}/edit`} variant="secondary" size="sm">
              <Pencil aria-hidden="true" className="size-3.5" />
              Edit shop
            </ButtonLink>
            {isLive ? (
              <Link
                href={`/shop/${shop.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonStyles({ variant: "primary", size: "sm" }))}
              >
                Open public page
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </Link>
            ) : (
              <ButtonLink href="/seller/shops" variant="ghost" size="sm">
                All my shops
              </ButtonLink>
            )}
          </>
        }
      />

      <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface-muted/50 px-4 py-3 text-xs leading-relaxed text-muted">
        <Eye aria-hidden="true" className="size-4 shrink-0 text-accent-600" />
        <p>
          Previewing as a shop member.{" "}
          {isLive
            ? "This shop is approved or active, so customers see the same page at its public address."
            : "Customers cannot see this page yet — it stays private until an administrator approves and activates the shop."}
        </p>
      </div>

      <div className="overflow-hidden rounded-panel border border-line bg-canvas shadow-soft">
        <StorefrontView
          mode="preview"
          shop={{
            id: shop.id,
            name: shop.name,
            slug: shop.slug,
            description: shop.description,
            category: shop.category,
            brandColor: shop.brandColor,
            openingHours: shop.openingHours,
            logoUrl: shop.logoUrl,
            coverImageUrl: shop.coverImageUrl,
            status: shop.status,
            addressLine: shop.addressLine,
            city: shop.city,
            district: shop.district,
            country: shop.country,
            contactEmail: shop.contactEmail,
            contactPhone: shop.contactPhone,
            contactWhatsapp: shop.contactWhatsapp,
            websiteUrl: shop.websiteUrl,
          }}
        />
      </div>

      <Card className="bg-surface-muted/40">
        <CardBody>
          <ShopReviewHistory notes={notes} title="Moderation history" limit={8} />
        </CardBody>
      </Card>
    </div>
  );
}
