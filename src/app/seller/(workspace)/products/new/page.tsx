import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { getEntitlements } from "@/lib/data/entitlements";
import type { Metadata } from "next";
import { ArrowLeft, Package } from "lucide-react";
import Link from "next/link";

import { SellerHeader } from "@/components/seller/workspace";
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

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Add product"),
  };
}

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
  const localize = translator(await getLocale());

  await requireRole(["seller"], "/seller/products/new");
  const configured = isSupabaseConfigured();
  const contextResult = await getSellerProductContext();
  const context = contextResult.data;

  const candidates: ProductFormShop[] = (context?.shops ?? [])
    .filter((shop) => shop.canManage)
    .map((shop) => ({
      id: shop.id,
      name: shop.name,
      currency: shop.currency,
      slug: shop.slug,
    }));

  const plans = await Promise.all(
    candidates.map((shop) => getEntitlements(shop.id)),
  );
  const manageableShops = candidates.filter((_, i) => {
    const plan = plans[i];
    return plan && plan.used < plan.limit;
  });

  const defaults: ProductFormValues = {
    ...INITIAL_PRODUCT_VALUES,
    shopId: manageableShops[0]?.id ?? "",
  };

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
        eyebrow={localize("Product catalogue")}
        title={localize("Add a product")}
        description={localize(
          "Start with a private draft. Add photos, pricing and stock before publishing.",
        )}
      />

      {contextResult.error ? (
        <Alert variant="error" title={localize("We could not load your shops")}>
          {localize(contextResult.error)}
        </Alert>
      ) : !context || !context.isApprovedSeller ? (
        <Alert
          variant="warning"
          title={localize("Approved seller access required")}
        >
          {localize(
            "Only approved sellers can add products. Your seller application is not approved right now.",
          )}{" "}
          <Link
            href="/seller/onboarding"
            className="font-semibold underline underline-offset-4"
          >
            {localize("View your seller application")}
          </Link>
          .
        </Alert>
      ) : candidates.length > 0 && manageableShops.length === 0 ? (
        <Alert variant="warning">
          {plans.includes(null)
            ? localize("Could not verify all shop limits. Please retry.")
            : localize(
                "Your shops have reached their product limits. Drafts and archived products count toward each limit.",
              )}{" "}
          <Link href="/seller/subscriptions" className="underline">
            {localize("View plans")}
          </Link>
        </Alert>
      ) : manageableShops.length === 0 ? (
        <Alert
          variant="info"
          title={localize("No shop available for new products")}
        >
          {context.shops.length === 0
            ? localize(
                "Create a shop first, then come back here to add products to it.",
              )
            : localize(
                "You do not manage any open shops right now. Products can only be added by approved seller owners or managers of an open shop.",
              )}{" "}
          <Link
            href={
              context.shops.length === 0 ? "/seller/shops/new" : "/seller/shops"
            }
            className="font-semibold underline underline-offset-4"
          >
            {context.shops.length === 0
              ? localize("Create a shop")
              : localize("View my shops")}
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
              {localize("New products start as")}{" "}
              <span className="font-semibold text-ink">
                {localize("drafts")}
              </span>{" "}
              {localize(
                "and stay private. Selected images upload to private storage after the draft is created, then the editor opens so you can review everything and publish when ready.",
              )}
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
