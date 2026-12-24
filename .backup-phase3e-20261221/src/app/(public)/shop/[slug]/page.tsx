import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { StorefrontView } from "@/components/storefront/storefront-view";
import { getPublicShopBySlug } from "@/lib/data/shops";
import { getPublicProducts } from "@/lib/data/public-products";
import { normalizePublicProductQuery } from "@/lib/products/public-query";

export const dynamic = "force-dynamic";

const getShop = cache(getPublicShopBySlug);

interface ShopPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: ShopPageProps): Promise<Metadata> {
  const { slug } = await params;
  const shop = await getShop(slug);

  if (!shop) {
    return {
      title: "Shop not found",
      robots: { index: false, follow: false },
    };
  }

  const description =
    shop.description?.slice(0, 160) ||
    `Visit ${shop.name} on Weitrade, Rwanda's multi-vendor marketplace.`;

  return {
    title: shop.name,
    description,
    openGraph: {
      title: shop.name,
      description,
    },
  };
}

export default async function ShopPage({ params, searchParams }: ShopPageProps) {
  const { slug } = await params;
  const paramsResolved = await searchParams;
  const shop = await getShop(slug);

  if (!shop) notFound();

  const normalized = normalizePublicProductQuery({
    query: typeof paramsResolved.q === "string" ? paramsResolved.q : undefined,
    category:
      typeof paramsResolved.category === "string"
        ? paramsResolved.category
        : undefined,
    sort:
      typeof paramsResolved.sort === "string" ? paramsResolved.sort : undefined,
    page:
      typeof paramsResolved.page === "string" ? paramsResolved.page : undefined,
  });

  const result = await getPublicProducts({
    shopId: shop.id,
    query: normalized.query,
    category: normalized.category,
    sort: normalized.sort,
    page: normalized.page,
    pageSize: normalized.pageSize,
  });

  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));

  return (
    <StorefrontView
      shop={shop}
      mode="public"
      products={result.data}
      productQuery={normalized.query}
      productCategory={normalized.category}
      productSort={normalized.sort}
      productPage={Math.min(normalized.page, totalPages)}
      productPageSize={result.pageSize}
      productTotalPages={totalPages}
    />
  );
}
