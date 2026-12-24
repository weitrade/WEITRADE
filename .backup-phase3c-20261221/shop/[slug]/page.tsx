import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { StorefrontView } from "@/components/storefront/storefront-view";
import { getPublicShopBySlug } from "@/lib/data/shops";

export const dynamic = "force-dynamic";

const getShop = cache(getPublicShopBySlug);

interface ShopPageProps {
  params: Promise<{ slug: string }>;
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

export default async function ShopPage({ params }: ShopPageProps) {
  const { slug } = await params;
  const shop = await getShop(slug);

  if (!shop) notFound();

  return <StorefrontView shop={shop} mode="public" />;
}
