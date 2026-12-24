import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { money } from "@/lib/markets";
import type { Metadata } from "next";
import {
  ArrowLeft,
  CalendarClock,
  Clock,
  Package,
  ShieldAlert,
  Store,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AuditTrail } from "@/components/admin/audit-trail";
import { ProductModerationPanel } from "@/components/admin/moderation-decision-panel";
import { AdminHeader } from "@/components/admin/workspace";
import {
  ProductStatusBadge,
  getProductStatusLabel,
} from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { getCategoryDefinition } from "@/config/marketplace";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminProductDetail } from "@/lib/data/admin-products";
import { getProductActionOptions } from "@/lib/admin/product-options";
import type { ProductStatus } from "@/types/domain";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Review product"),
  };
}

interface AdminProductDetailPageProps {
  params: Promise<{ id: string }>;
}

const STATUS_GUIDANCE: Partial<
  Record<
    ProductStatus,
    {
      variant: "info" | "success" | "warning" | "error";
      title: string;
      body: string;
    }
  >
> = {
  draft: {
    variant: "info",
    title: "Private draft",
    body: "This product is not visible to customers. The seller is still preparing it.",
  },
  published: {
    variant: "success",
    title: "Published and visible where eligible",
    body: "This product appears in public results only if its shop is publicly eligible. Suspend it to hide it while reviewing an issue.",
  },
  archived: {
    variant: "info",
    title: "Archived by the seller",
    body: "This product is not visible to customers. The seller has archived it.",
  },
  suspended: {
    variant: "warning",
    title: "Suspended and hidden from customers",
    body: "This product is not visible in catalogue results, search or storefronts. Restore it to return it to its previous status when appropriate.",
  },
};

export default async function AdminProductDetailPage({
  params,
}: AdminProductDetailPageProps) {
  const localize = translator(await getLocale());

  const { id } = await params;
  const { security } = await requireAdminMfa(`/admin/products/${id}`);
  const result = await getAdminProductDetail(id);

  if (result.error) {
    return (
      <div className="space-y-7">
        <ButtonLink
          href="/admin/products"
          variant="ghost"
          size="sm"
          className="-ml-2"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {localize("Back to products")}
        </ButtonLink>
        <Alert
          variant="error"
          title={localize("We could not load this product")}
        >
          {localize(result.error)}
        </Alert>
      </div>
    );
  }

  if (!result.data) notFound();

  const { product, shop, images, audit } = result.data;
  const category = getCategoryDefinition(product.category);
  const actions = getProductActionOptions(product.status);
  const guidance = STATUS_GUIDANCE[product.status];
  const suspensionReason =
    product.status === "suspended" ? (product.suspension_reason ?? null) : null;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ButtonLink
          href="/admin/products"
          variant="ghost"
          size="sm"
          className="-ml-2"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {localize("Back to products")}
        </ButtonLink>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <CalendarClock aria-hidden="true" className="size-3.5" />
          {localize("Created")} {localize.date(product.created_at)}
        </p>
      </div>

      <AdminHeader
        eyebrow={localize("Product moderation")}
        title={product.name}
        description={localize.format("{0} · {1} · /shop/{2}", [
          money(product.price_rwf, product.currency),
          shop.name,
          shop.slug,
        ])}
        actions={
          <>
            <ProductStatusBadge status={product.status} />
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
            "Suspending or restoring this product requires an authenticator code confirmed within the last 15 minutes.",
          )}{" "}
          <Link
            href={`/admin/security?next=${encodeURIComponent(`/admin/products/${product.id}`)}`}
            className="font-semibold underline underline-offset-4"
          >
            {localize("Confirm code in Security & MFA")}
          </Link>
          .
        </Alert>
      ) : null}

      {suspensionReason ? (
        <Alert variant="warning" title={localize("Suspension reason")}>
          {suspensionReason}
        </Alert>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className="min-w-0 space-y-6">
          <Card className="overflow-hidden">
            <CardBody className="space-y-5">
              <div className="flex flex-wrap items-start gap-4">
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-ink">
                    {product.name}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {category?.name ?? product.category}
                    {product.sku
                      ? localize.format(" · SKU {0}", [product.sku])
                      : ""}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {localize("Updated")} {localize.date(product.updated_at)}
                    {product.published_at
                      ? localize.format(" · Published {0}", [
                          localize.date(product.published_at),
                        ])
                      : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-2xl font-bold text-ink">
                    {money(product.price_rwf, product.currency)}
                  </p>
                  <p className="text-xs text-muted">
                    {localize("Stock:")} {product.stock_quantity}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
                  {localize("Description")}
                </h3>
                <p className="mt-2 whitespace-pre-line break-words rounded-2xl border border-line bg-surface-muted/40 px-4 py-3.5 text-sm leading-relaxed text-ink-soft">
                  {product.description || localize("No description provided.")}
                </p>
              </div>

              {images.length > 0 ? (
                <div>
                  <h3 className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
                    {localize("Images")}
                  </h3>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {images.map((image) => (
                      <div
                        key={image.id}
                        className="overflow-hidden rounded-xl border border-line bg-surface-muted"
                      >
                        {image.signedUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={image.signedUrl}
                            alt={image.altText ?? product.name}
                            className="aspect-square w-full object-cover"
                          />
                        ) : (
                          <div className="flex aspect-square items-center justify-center text-muted">
                            <Package className="size-5" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted">
                  {localize("No product images uploaded.")}
                </p>
              )}
            </CardBody>
          </Card>

          <Card className="min-w-0 overflow-hidden rounded-panel">
            <CardBody className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <Store aria-hidden="true" className="size-4" />
                </span>
                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                  {localize("Shop and seller")}
                </h2>
              </div>
              <dl className="grid rounded-card bg-brand-50/50 p-4 gap-x-6 gap-y-4 sm:grid-cols-2">
                <div>
                  <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Shop")}
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-ink">
                    {shop.name}
                  </dd>
                  <dd className="mt-0.5 text-xs text-muted">
                    {localize("/shop/")}
                    {shop.slug}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Shop status")}
                  </dt>
                  <dd className="mt-1 text-sm text-ink-soft">{shop.status}</dd>
                </div>
                <div>
                  <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Seller")}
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
                    {localize("Category")}
                  </dt>
                  <dd className="mt-1 text-sm text-ink-soft">
                    {category?.name ?? product.category}
                  </dd>
                </div>
              </dl>
            </CardBody>
          </Card>

          <ProductModerationPanel
            targetId={product.id}
            targetName={product.name}
            statusLabel={getProductStatusLabel(product.status)}
            actions={actions}
          />
        </div>

        <aside className="min-w-0 space-y-6">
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
                {localize("Created")} {localize.date(product.created_at)}
              </p>
              <p className="flex flex-wrap items-center gap-2">
                <CalendarClock
                  aria-hidden="true"
                  className="size-3.5 shrink-0"
                />
                {localize("Updated")} {localize.date(product.updated_at)}
              </p>
              {product.published_at ? (
                <p className="flex flex-wrap items-center gap-2">
                  <CalendarClock
                    aria-hidden="true"
                    className="size-3.5 shrink-0"
                  />
                  {localize("Published")} {localize.date(product.published_at)}
                </p>
              ) : null}
              {product.suspended_at ? (
                <p className="flex flex-wrap items-center gap-2">
                  <ShieldAlert
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-danger-600"
                  />
                  {localize("Suspended")} {localize.date(product.suspended_at)}
                </p>
              ) : null}
              {product.archived_at ? (
                <p className="flex flex-wrap items-center gap-2">
                  <CalendarClock
                    aria-hidden="true"
                    className="size-3.5 shrink-0"
                  />
                  {localize("Archived")} {localize.date(product.archived_at)}
                </p>
              ) : null}
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}
