import type { Metadata } from "next";
import { ArrowLeft, Package } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/shared/page-header";
import {
  ProductForm,
  type ProductFormShop,
  type ProductFormValues,
} from "@/components/seller/product-form";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { getSellerProductContext } from "@/lib/data/products";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Add product",
};

const INITIAL_PRODUCT_VALUES: ProductFormValues = {
  shopId: "",
  name: "",
  description: "",
  category: "",
  priceRwf: "0",
  stockQuantity: "0",
  sku: "",
};

export default async function NewProductPage() {
  await requireRole(["seller"], "/seller/products/new");
  const configured = isSupabaseConfigured();
  const contextResult = await getSellerProductContext();
  const context = contextResult.data;

  const manageableShops: ProductFormShop[] = (context?.shops ?? [])
    .filter((shop) => shop.canManage)
    .map((shop) => ({ id: shop.id, name: shop.name, slug: shop.slug }));

  const defaults: ProductFormValues = {
    ...INITIAL_PRODUCT_VALUES,
    shopId: manageableShops[0]?.id ?? "",
  };

  return (
    <div className="space-y-7">
      <div>
        <ButtonLink href="/seller/products" variant="ghost" size="sm" className="-ml-2">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to products
        </ButtonLink>
      </div>

      <PageHeader
        eyebrow="Product catalogue"
        title="Add a product"
        description="Save a new product as a private draft. Add photos, price in RWF and stock, then publish it from the product editor when every detail is ready."
      />

      {contextResult.error ? (
        <Alert variant="error" title="We could not load your shops">
          {contextResult.error}
        </Alert>
      ) : !context || !context.isApprovedSeller ? (
        <Alert variant="warning" title="Approved seller access required">
          Only approved sellers can add products. Your seller application is not
          approved right now.{" "}
          <Link
            href="/seller/onboarding"
            className="font-semibold underline underline-offset-4"
          >
            View your seller application
          </Link>
          .
        </Alert>
      ) : manageableShops.length === 0 ? (
        <Alert variant="info" title="No shop available for new products">
          {context.shops.length === 0
            ? "Create a shop first, then come back here to add products to it."
            : "You do not manage any open shops right now. Products can only be added by approved seller owners or managers of an open shop."}{" "}
          <Link
            href={context.shops.length === 0 ? "/seller/shops/new" : "/seller/shops"}
            className="font-semibold underline underline-offset-4"
          >
            {context.shops.length === 0 ? "Create a shop" : "View my shops"}
          </Link>
          .
        </Alert>
      ) : (
        <>
          <div className="flex items-start gap-3 rounded-card border border-line bg-surface-muted/50 p-4 text-sm leading-relaxed text-ink-soft">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
              <Package aria-hidden="true" className="size-4" />
            </span>
            <p>
              New products start as <span className="font-semibold text-ink">drafts</span>{" "}
              and stay private. Selected images upload to private storage after
              the draft is created, then the editor opens so you can review
              everything and publish when ready.
            </p>
          </div>

          <ProductForm
            mode="create"
            shops={manageableShops}
            defaults={defaults}
            configured={configured}
          />
        </>
      )}

    </div>
  );
}
