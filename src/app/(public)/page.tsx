import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Globe2,
  MapPin,
  MessageSquare,
  Store,
} from "lucide-react";
import { marketplaceCategories } from "@/config/categories";
import { getAuthContext } from "@/lib/auth/session";
import { getFeaturedShops } from "@/lib/data/shops";
import { getPublicProducts } from "@/lib/data/public-products";
import { FeaturedShops } from "@/components/home/featured-shops";
import { Hero } from "@/components/home/hero";
import { PopularProducts } from "@/components/home/popular-products";
import { SellerRoadmapDialog } from "@/components/home/seller-roadmap-dialog";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: { absolute: "Weitrade — Global marketplace" },
};

export default async function HomePage() {
  const localize = translator(await getLocale());

  const [shops, result, auth] = await Promise.all([
    getFeaturedShops(3),
    getPublicProducts({ pageSize: 6 }),
    getAuthContext(),
  ]);
  const trustPoints = [
    {
      icon: BadgeCheck,
      title: "Verified shops",
      body: "Every shop is reviewed before it goes live.",
    },
    {
      icon: Globe2,
      title: "Shop in local currency",
      body: "Prices show in each shop’s own currency.",
    },
    {
      icon: MessageSquare,
      title: "Talk to the seller",
      body: "Ask about stock, delivery or pickup before you order.",
    },
  ];

  return (
    <>
      <Hero />
      <section
        className="container-page pt-5"
        aria-label={localize("Why shop on Weitrade")}
      >
        <div className="grid gap-1 rounded-panel border border-line bg-white p-2 shadow-soft sm:grid-cols-3">
          {trustPoints.map(({ icon: Icon, title, body }, index) => (
            <div
              key={title}
              className={
                "flex items-start gap-3 rounded-xl p-3 sm:p-4 " +
                (index > 0 ? "sm:border-l sm:border-line" : "")
              }
            >
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink">{localize(title)}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">
                  {localize(body)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section
        className="container-page py-7 sm:py-10"
        aria-labelledby="departments"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4">
          <h2 id="departments" className="market-title">
            {localize("Shop by department")}
          </h2>
          <Link className="market-link" href="/categories">
            {localize("All categories")}{" "}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
          {marketplaceCategories.map(({ slug, name, icon: Icon }) => (
            <Link
              key={slug}
              href={`/search?category=${slug}`}
              className="department-link"
            >
              <Icon size={23} strokeWidth={1.7} aria-hidden="true" />
              {name}
            </Link>
          ))}
        </div>
      </section>

      {result.error ? (
        <div className="container-page pb-6" role="status">
          {localize("Products could not load.")}{" "}
          <Link className="market-link" href="/products">
            {localize("Try again")}
          </Link>
        </div>
      ) : (
        <PopularProducts products={result.data} signedIn={Boolean(auth)} />
      )}
      {shops.length ? (
        <FeaturedShops shops={shops} />
      ) : (
        <section
          id="featured-shops"
          className="container-page scroll-mt-28 pb-7"
        >
          <div className="flex flex-wrap items-center gap-4 rounded-panel border border-line bg-white p-5 sm:p-7">
            <BadgeCheck className="size-9 text-brand-700" aria-hidden="true" />
            <div className="min-w-0 flex-1 basis-56">
              <h2 className="font-display text-xl font-bold">
                {localize("Independent shops")}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {localize(
                  "No featured shops to show right now. Explore the marketplace or apply to open yours.",
                )}
              </p>
            </div>
            <ButtonLink href="/search" variant="secondary">
              {localize("Browse shops")}{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </ButtonLink>
          </div>
        </section>
      )}
      <section className="container-page py-6 sm:py-10">
        <div className="market-seller flex flex-wrap items-center justify-between gap-6 rounded-panel p-6 text-white sm:p-10">
          <div className="max-w-xl">
            <p className="market-label flex items-center gap-2 text-gold-300">
              <Store size={16} aria-hidden="true" />{" "}
              {localize("Sell on Weitrade")}
            </p>
            <h2 className="market-title mt-3">
              {localize("Give your shop a wider reach.")}
            </h2>
            <p className="mt-3 text-brand-50">
              {localize(
                "Apply for review, create your storefront and manage products, orders and messages in one place.",
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <ButtonLink href="/seller/onboarding" variant="accent">
              {localize("Start selling")}{" "}
              <ArrowRight aria-hidden="true" size={16} />
            </ButtonLink>
            <SellerRoadmapDialog />
          </div>
        </div>
        <p className="mt-5 flex items-start gap-2 text-sm text-muted">
          <MapPin className="size-5 shrink-0" aria-hidden="true" />
          {localize(
            "Location-based browsing is planned. For now, check the location on each storefront and arrange payment directly with the seller.",
          )}
        </p>
      </section>
    </>
  );
}
