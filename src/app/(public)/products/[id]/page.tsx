import { signInPath } from "@/lib/auth/routes";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { T, Estimate } from "@/components/preferences";
import { money, countryName } from "@/lib/markets";
import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { getCategoryDefinition } from "@/config/marketplace";
import { getBrandPalette } from "@/config/shop-theme";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { ProductGallery } from "@/components/storefront/product-media";

import { getPublicProductById } from "@/lib/data/public-products";
import { PurchaseForm } from "@/components/storefront/purchase-form";
import { toggleFavouriteAction } from "@/lib/customer/favourites-actions";
import { isProductFavourited } from "@/lib/data/favourites";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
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

export default async function ProductPage({
  params,
  searchParams,
}: ProductPageProps) {
  const localize = translator(await getLocale());

  const { error } = await searchParams;
  const { id } = await params;
  const result = await getPublicProductById(id);

  if (result.error) {
    return (
      <div className="container-page py-12">
        <Alert
          variant="error"
          title={localize("We could not load this product")}
        >
          {localize(result.error)}
          <Link href="/products" className="market-link ml-2">
            {localize("Browse products")}
          </Link>
        </Alert>
      </div>
    );
  }

  if (!result.data) notFound();

  const product = result.data;

  const { userId } = await auth();
  const isFavourited = userId ? await isProductFavourited(product.id) : false;

  // Record a real product view (server-side, best-effort; never blocks render).
  try {
    const supabase = await createClient();
    await supabase.rpc("record_product_view", { p_product_id: product.id });
  } catch (error) {
    console.error("Unable to record product view.", error);
  }

  const category = getCategoryDefinition(product.category);
  const palette = getBrandPalette(product.shop.brandColor);
  const images = product.images.filter((image) => image.signedUrl);
  const place =
    [
      product.shop.district,
      product.shop.city,
      localize.region(product.shop.country, countryName(product.shop.country)),
    ]
      .filter(Boolean)
      .join(", ") || product.shop.country;

  return (
    <div className="container-page pb-12">
      <nav
        aria-label={localize("Breadcrumb")}
        className="flex flex-wrap items-center gap-x-3 py-3 text-sm"
      >
        <Link className="market-link" href="/">
          {localize("Home")}
        </Link>
        <span aria-hidden="true">/</span>
        <Link className="market-link" href="/products">
          {localize("Products")}
        </Link>
        {category && (
          <>
            <span aria-hidden="true">/</span>
            <Link
              className="market-link"
              href={`/products?category=${product.category}`}
            >
              {localize(category.name)}
            </Link>
          </>
        )}
      </nav>
      <div className="grid items-start gap-5 lg:grid-cols-[1.08fr_1fr] lg:gap-10">
        <ProductGallery key={product.id} images={images} name={product.name} />
        <div className="min-w-0 space-y-5 wrap-anywhere">
          <section className="rounded-panel border border-line bg-white p-4 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="market-label text-clay">
                {category?.name ?? product.category}
              </span>
              <Badge variant={product.available ? "success" : "warning"} dot>
                {product.available
                  ? localize.format("{0} in stock", [product.stockQuantity])
                  : localize("Out of stock")}
              </Badge>
            </div>
            <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              {product.name}
            </h1>
            <p className="mt-3 font-display text-2xl font-extrabold tracking-tight text-brand-800 sm:text-3xl">
              {money(product.priceRwf, product.currency)}
              <Estimate
                rows={[{ currency: product.currency, value: product.priceRwf }]}
              />
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-brand-800">
              <Link
                className="rounded-lg bg-brand-50 px-3 py-2 hover:underline"
                href={"/search?country=" + product.shop.country + "#shops"}
              >
                <T id="Shops in" />{" "}
                {localize.region(
                  product.shop.country,
                  countryName(product.shop.country),
                )}
              </Link>
              <Link
                className="rounded-lg bg-brand-50 px-3 py-2 hover:underline"
                href={
                  "/products?currency=" +
                  product.currency +
                  "&category=" +
                  encodeURIComponent(product.category ?? "")
                }
              >
                <T id="Compare in" /> {product.currency}
              </Link>
            </div>
            {error === "cart" && (
              <Alert
                variant="error"
                className="mt-4"
                title={localize("Could not add to cart")}
              >
                {localize("Check the available quantity and try again.")}
              </Alert>
            )}
            {product.shop.settings && (
              <section className="my-4 rounded-xl border border-line bg-surface-muted p-3 text-sm">
                <h2 className="font-bold">
                  <T id="Delivery fees" />
                </h2>
                {(["domestic_fee", "international_fee"] as const).map((key) => {
                  const settings = product.shop.settings!;
                  const fee = settings[key];
                  return (
                    <div
                      className="mt-2 flex flex-wrap justify-between gap-2"
                      key={key}
                    >
                      <span>
                        {key === "domestic_fee" ? (
                          localize.region(
                            product.shop.country,
                            countryName(product.shop.country),
                          )
                        ) : (
                          <T id="International" />
                        )}
                      </span>
                      <strong>
                        {key === "international_fee" &&
                        !settings.international_enabled ? (
                          <T id="Destination unavailable" />
                        ) : fee == null ? (
                          <T id="Quote separately" />
                        ) : fee === 0 ? (
                          <T id="Free shipping" />
                        ) : (
                          money(fee, product.currency)
                        )}
                      </strong>
                    </div>
                  );
                })}
              </section>
            )}
            {product.available ? (
              <PurchaseForm
                key={error ?? "ready"}
                id={product.id}
                stock={product.stockQuantity}
              />
            ) : (
              <p className="mt-2 text-sm text-muted">
                {localize("This item is currently unavailable.")}
              </p>
            )}
            <div className="my-3">
              {userId ? (
                <form action={toggleFavouriteAction}>
                  <input type="hidden" name="productId" value={product.id} />
                  <button
                    type="submit"
                    aria-pressed={isFavourited}
                    className="market-link"
                  >
                    <Heart
                      size={18}
                      aria-hidden="true"
                      className={isFavourited ? "fill-clay text-clay" : ""}
                    />
                    {isFavourited
                      ? localize("Saved to wishlist")
                      : localize("Save to wishlist")}
                  </button>
                </form>
              ) : (
                <Link
                  href={signInPath(`/products/${product.id}`)}
                  className="market-link"
                >
                  <Heart size={18} aria-hidden="true" />{" "}
                  {localize("Sign in to save to wishlist")}
                </Link>
              )}
            </div>
            <p className="flex gap-2 border-t border-line pt-4 text-sm leading-relaxed text-muted">
              <ShieldCheck size={18} aria-hidden="true" />{" "}
              {localize(
                "Payment is arranged directly with the seller. Fulfilled by",
              )}{" "}
              {product.shop.name}, {place}.
            </p>
          </section>
          <section className="rounded-card border border-line bg-white p-5">
            <h2 className="market-label text-muted">{localize("Sold by")}</h2>
            <Link
              href={`/shop/${product.shop.slug}`}
              className="mt-3 flex items-center gap-3 hover:text-brand-700"
            >
              {product.shop.logoUrl ? (
                <Image
                  src={product.shop.logoUrl}
                  alt=""
                  width={48}
                  height={48}
                  unoptimized
                  className="size-12 rounded-xl object-cover"
                />
              ) : (
                <span
                  className="flex size-12 shrink-0 items-center justify-center rounded-xl font-bold text-white"
                  style={{ backgroundColor: palette.primary }}
                >
                  {product.shop.name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <span className="flex-1 font-display font-bold">
                {product.shop.name}
                <span className="mt-1 flex items-center gap-1 text-sm font-normal text-muted">
                  <MapPin size={15} aria-hidden="true" />
                  {place}
                </span>
              </span>
              <span className="hidden text-sm sm:inline">
                {localize("Visit shop")}
              </span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </section>
          {product.description && (
            <section className="px-2 py-1">
              <h2 className="font-display text-xl font-bold">
                {localize("Description")}
              </h2>
              <p className="mt-2 whitespace-pre-line leading-relaxed text-ink-soft">
                {product.description}
              </p>
            </section>
          )}
          <ButtonLink href="/products" variant="ghost">
            <ArrowLeft size={16} aria-hidden="true" />{" "}
            {localize("Back to products")}
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
