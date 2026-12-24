import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { major } from "@/lib/markets";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";

import { SellerHeader } from "@/components/seller/workspace";
import { ProductStatusBadge } from "@/components/shared/status-badge";
import {
  ProductForm,
  type ProductFormValues,
} from "@/components/seller/product-form";
import { ProductImageManager } from "@/components/seller/product-image-manager";
import { ProductStatusActions } from "@/components/seller/product-status-actions";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import {
  getSellerProductById,
  getSellerProductContext,
} from "@/lib/data/products";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Edit product"),
  };
}

interface EditProductPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const NOTICES: Record<
  string,
  { variant: "success" | "warning"; title: string; body: string }
> = {
  created: {
    variant: "success",
    title: "Draft created",
    body: "Your product is saved as a draft. Add images and complete the details, then publish it when it is ready.",
  },
  upload_partial: {
    variant: "warning",
    title: "Draft created, but some images did not upload",
    body: "Your product draft is saved. One or more selected images could not be uploaded. Add them below and try again.",
  },
};

function productFormDefaults(product: {
  shop_id: string;
  name: string;
  description: string | null;
  category: string;
  currency: string;
  price_rwf: number;
  stock_quantity: number;
  sku: string | null;
}): ProductFormValues {
  return {
    shopId: product.shop_id,
    name: product.name,
    description: product.description ?? "",
    category: product.category,
    priceRwf: major(product.price_rwf, product.currency),
    stockQuantity: String(product.stock_quantity),
    sku: product.sku ?? "",
  };
}

export default async function EditProductPage({
  params,
  searchParams,
}: EditProductPageProps) {
  const localize = translator(await getLocale());

  await requireRole(["seller"], "/seller/products");
  const [{ id }, query] = await Promise.all([params, searchParams]);

  const contextResult = await getSellerProductContext();
  if (contextResult.error || !contextResult.data) {
    return (
      <div className="space-y-7">
        <ButtonLink
          href="/seller/products"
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
          {contextResult.error ?? localize("Please try again shortly.")}
        </Alert>
      </div>
    );
  }

  const context = contextResult.data;
  const result = await getSellerProductById(context, id);

  if (result.error) {
    return (
      <div className="space-y-7">
        <ButtonLink
          href="/seller/products"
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

  const { product, shop, images, canManage } = result.data;
  const configured = Boolean(getPublicSupabaseConfig());
  const suspended = product.status === "suspended";
  const readOnly = !canManage || suspended;

  const noticeKey = typeof query.notice === "string" ? query.notice : null;
  const notice = noticeKey ? NOTICES[noticeKey] : null;

  return (
    <div className="space-y-7">
      <div>
        <ButtonLink
          href="/seller/products"
          variant="ghost"
          size="sm"
          className="-ml-2"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {localize("Back to products")}
        </ButtonLink>
      </div>

      <SellerHeader
        eyebrow={localize("Product editor")}
        title={product.name}
        description={
          suspended
            ? localize(
                "This product is suspended by a marketplace administrator. Its details are visible here, but it cannot be changed, published, archived or have images removed while suspended.",
              )
            : canManage
              ? localize(
                  "Edit the product details and images, then save changes. Publishing and archiving use the audited catalogue workflow and never change ownership.",
                )
              : localize(
                  "Review this product's details, status and images. Your account has read-only access to this product right now.",
                )
        }
        actions={<ProductStatusBadge status={product.status} />}
      />

      {notice ? (
        <Alert variant={notice.variant} title={localize(notice.title)}>
          {notice.body}
        </Alert>
      ) : null}

      {suspended ? (
        <Alert variant="warning" title={localize("This product is suspended")}>
          <p>
            {localize(
              "Suspended products remain under administrator control. Sellers cannot edit the product, publish or archive it, or add and remove its images.",
            )}
          </p>
          {product.suspension_reason ? (
            <p className="mt-2 rounded-xl bg-white/60 px-3 py-2 text-sm leading-relaxed text-warning-700">
              <span className="font-semibold">
                {localize("Administrator reason:")}{" "}
              </span>
              {product.suspension_reason}
            </p>
          ) : null}
        </Alert>
      ) : !canManage ? (
        <Alert variant="info" title={localize("Read-only product access")}>
          {!context.isApprovedSeller
            ? localize(
                "Your seller application is not approved right now, so you cannot change this product.",
              )
            : shop.status === "suspended" || shop.status === "closed"
              ? localize(
                  "This shop is not open right now. Its products stay read-only until the shop is active again.",
                )
              : localize(
                  "You are a staff member or do not manage this shop. Staff can view products and images, but only approved seller owners and managers can edit, publish, archive or change images.",
                )}{" "}
          <span className="font-semibold text-ink">
            {localize("Shop:")} {shop.name}.
          </span>
        </Alert>
      ) : null}

      {canManage && !suspended ? (
        <section className="rounded-panel border border-brand-200 bg-brand-50 p-5 shadow-soft sm:p-6">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div>
              <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                {localize("Product status and actions")}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {localize(
                  "Publishing requires a name, a description of at least 20 characters, a price above zero and at least one image. Archiving hides the product from public discovery.",
                )}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ProductStatusBadge status={product.status} />
            </div>
          </div>

          <div className="mt-4">
            <ProductStatusActions
              productId={product.id}
              status={product.status}
              canManage={canManage}
            />
          </div>
        </section>
      ) : null}

      <ProductImageManager
        key={product.id}
        productId={product.id}
        images={images.map((image) => ({
          id: image.id,
          objectPath: image.objectPath,
          altText: image.altText,
          position: image.position,
          signedUrl: image.signedUrl,
        }))}
        disabled={readOnly}
      />

      <ProductForm
        mode="edit"
        productId={product.id}
        shops={context.shops.map((item) => ({
          id: item.id,
          name: item.name,
          currency: item.currency,
          slug: item.slug,
        }))}
        shopName={shop.name}
        defaults={productFormDefaults(product)}
        configured={configured}
        readOnly={readOnly}
        disabled={suspended}
        imageCount={images.length}
        initialStatus={product.status}
      />
    </div>
  );
}
