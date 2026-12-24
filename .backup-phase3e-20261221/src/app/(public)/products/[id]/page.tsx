import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Package, Store } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { getCategoryDefinition } from "@/config/marketplace";
import { getBrandPalette } from "@/config/shop-theme";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";

import { getPublicProductById } from "@/lib/data/public-products";
import { formatRwf } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const result = await getPublicProductById(id);

  if (!result.data) {
    return {
      title: "Product not found",
      robots: { index: false, follow: false },
    };
  }

  const product = result.data;
  const description =
    product.description?.slice(0, 160) ||
    `${product.name} from ${product.shop.name} on Weitrade.`;

  return {
    title: product.name,
    description,
    openGraph: {
      title: product.name,
      description,
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;
  const result = await getPublicProductById(id);

  if (result.error) {
    return (
      <div className="container-page py-12">
        <Alert variant="error" title="We could not load this product">
          {result.error}
        </Alert>
      </div>
    );
  }

  if (!result.data) notFound();

  const product = result.data;
  const category = getCategoryDefinition(product.category);
  const palette = getBrandPalette(product.shop.brandColor);
  const images = product.images.filter((image) => image.signedUrl);

  return (
    <div className="container-page py-8 sm:py-10">
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex items-center gap-1.5 text-xs text-muted"
      >
        <Link
          href="/"
          className="rounded font-medium transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
        >
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href="/products"
          className="rounded font-medium transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
        >
          Products
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-ink-soft">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-4">
          {images.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {images.map((image, index) => (
                <div
                  key={image.id}
                  className={`relative overflow-hidden rounded-card border border-line bg-surface-muted ${
                    index === 0 ? "sm:col-span-2" : ""
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full">
                    <Image
                      src={image.signedUrl as string}
                      alt={image.altText || product.name}
                      fill
                      unoptimized
                      sizes="(min-width: 1024px) 50vw, 100vw"
                      className="object-cover"
                      priority={index === 0}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex aspect-[4/3] w-full items-center justify-center rounded-card border border-line bg-surface-muted text-muted">
              <Package aria-hidden="true" className="size-10" />
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div>
            {category ? (
              <Badge variant="accent" className="mb-3">
                {category.name}
              </Badge>
            ) : null}
            <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-ink sm:text-4xl">
              {product.name}
            </h1>
            <p className="mt-2 font-display text-2xl font-extrabold tracking-[-0.03em] text-ink">
              {formatRwf(product.priceRwf)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge variant={product.available ? "brand" : "warning"}>
                {product.available
                  ? `${product.stockQuantity} in stock`
                  : "Out of stock"}
              </Badge>
              {!product.available ? (
                <span className="text-sm text-muted">
                  This item is currently unavailable.
                </span>
              ) : null}
            </div>
          </div>

          {product.description ? (
            <Card>
              <CardBody>
                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                  Description
                </h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                  {product.description}
                </p>
              </CardBody>
            </Card>
          ) : null}

          <Card>
            <CardBody>
              <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                Sold by
              </h2>
              <div className="mt-3 flex items-start gap-3">
                {product.shop.logoUrl ? (
                  <Image
                    src={product.shop.logoUrl}
                    alt={`${product.shop.name} logo`}
                    width={48}
                    height={48}
                    unoptimized
                    className="size-12 rounded-xl border border-line bg-surface object-cover"
                  />
                ) : (
                  <span
                    className="flex size-12 items-center justify-center rounded-xl font-display text-base font-extrabold text-white"
                    style={{ backgroundColor: palette.primary }}
                  >
                    {product.shop.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <Link
                    href={`/shop/${product.shop.slug}`}
                    className="font-display text-base font-bold tracking-[-0.02em] text-ink underline-offset-4 hover:text-brand-700 hover:underline"
                  >
                    {product.shop.name}
                  </Link>
                  <p className="mt-1 text-xs text-muted">
                    {[product.shop.district, product.shop.city]
                      .filter(Boolean)
                      .join(", ") || product.shop.country}
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <ButtonLink
                  href={`/shop/${product.shop.slug}`}
                  variant="secondary"
                  size="sm"
                >
                  <Store aria-hidden="true" className="size-4" />
                  Visit shop
                  <ArrowRight aria-hidden="true" className="size-4" />
                </ButtonLink>
              </div>
            </CardBody>
          </Card>

          <div>
            <ButtonLink href="/products" variant="ghost" size="sm">
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back to products
            </ButtonLink>
          </div>
        </div>
      </div>
    </div>
  );
}
