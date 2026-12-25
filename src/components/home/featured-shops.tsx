import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { T } from "@/components/preferences";
import { countryName } from "@/lib/markets";
import { ArrowRight, ArrowUpRight, MapPin, Store } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { getCategoryDefinition } from "@/config/marketplace";
import { getBrandPalette } from "@/config/shop-theme";
import { SectionHeading } from "@/components/shared/section-heading";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { PublicShopCard } from "@/types/domain";
import { cn } from "@/lib/utils";

interface FeaturedShopsProps {
  shops: PublicShopCard[];
}

/** Centres one or two shop cards instead of leaving empty grid columns. */
export function shopGridClass(count: number) {
  if (count === 1) return "mx-auto grid max-w-md gap-5";
  if (count === 2) return "mx-auto grid max-w-3xl gap-5 sm:grid-cols-2";
  return "grid gap-5 sm:grid-cols-2 lg:grid-cols-3";
}

function shopLocation(
  city: string | null,
  district: string | null,
  country: string,
) {
  return (
    [district, city, country].filter(Boolean).join(", ") ||
    (country === "RW" ? "Rwanda" : country)
  );
}

export function RealShopCard({ shop }: { shop: PublicShopCard }) {
  const localize = translator(useLocale());

  const palette = getBrandPalette(shop.brandColor);
  const category = getCategoryDefinition(shop.category);

  return (
    <Link
      href={`/shop/${shop.slug}`}
      className="group flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-soft transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-brand-300 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
    >
      <div
        className="relative h-28 overflow-hidden sm:h-32"
        style={{ backgroundColor: palette.soft }}
      >
        {shop.coverImageUrl ? (
          <Image
            src={shop.coverImageUrl}
            alt={localize.format("{0} cover image", [shop.name])}
            fill
            unoptimized
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <>
            <div
              aria-hidden="true"
              className="dot-grid absolute inset-0 opacity-40"
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <span
                className="flex size-14 items-center justify-center rounded-2xl font-display text-xl font-extrabold text-white shadow-soft"
                style={{ backgroundColor: palette.primary }}
              >
                {shop.name.slice(0, 1).toUpperCase()}
              </span>
            </div>
          </>
        )}
        <Badge
          variant="dark"
          dot
          className="absolute left-4 top-4 bg-brand-900/90 backdrop-blur"
        >
          {localize("Verified shop")}
        </Badge>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-ink/25 to-transparent"
        />
        {category ? (
          <span
            className="absolute right-4 top-4 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.625rem] font-semibold uppercase tracking-[0.06em] backdrop-blur"
            style={{
              borderColor: palette.border,
              backgroundColor: "rgba(255,255,255,0.88)",
              color: palette.deep,
            }}
          >
            {localize(category.name)}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start gap-3">
          {shop.logoUrl ? (
            <Image
              src={shop.logoUrl}
              alt={localize.format("{0} logo", [shop.name])}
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
              {shop.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <h3 className="truncate font-display text-lg font-bold tracking-[-0.02em] text-ink">
              {shop.name}
            </h3>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              <MapPin
                aria-hidden="true"
                className="size-3.5 shrink-0 text-accent-600"
              />
              <span className="truncate">
                {shopLocation(
                  shop.city,
                  shop.district,
                  localize.region(shop.country, countryName(shop.country)),
                )}
              </span>
            </p>
          </div>
        </div>

        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted">
          {shop.description || localize("Visit this storefront on Weitrade.")}
        </p>

        <span
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold"
          style={{ color: palette.primary }}
        >
          {shop.currency && (
            <span className="mr-auto rounded-md bg-brand-50 px-2 py-1 text-xs font-bold text-brand-800">
              {shop.currency}
            </span>
          )}
          <T id="Visit shop" />
          <ArrowUpRight
            aria-hidden="true"
            className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          />
        </span>
      </div>
    </Link>
  );
}

export function FeaturedShops({ shops }: FeaturedShopsProps) {
  const localize = translator(useLocale());

  const hasRealShops = shops.length > 0;

  return (
    <section
      id="featured-shops"
      className="scroll-mt-28 border-y border-line bg-surface-muted/60 py-8 sm:py-12"
    >
      <div className="container-page">
        <SectionHeading
          eyebrow={localize("Shops")}
          title={
            hasRealShops
              ? localize("Featured shops")
              : localize("Independent shops are joining soon")
          }
          description={
            hasRealShops
              ? localize("Meet the businesses behind the products.")
              : localize(
                  "We only list approved, real businesses here. Check back soon or open the first storefront in your category.",
                )
          }
          action={
            hasRealShops ? (
              <ButtonLink href="/search" variant="secondary" size="sm">
                <Translation id="Browse all shops" />
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            ) : (
              <ButtonLink href="/seller/onboarding" size="sm">
                <Translation id="Open your shop" />
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            )
          }
        />

        {hasRealShops ? (
          <div className={cn("mt-8", shopGridClass(shops.length))}>
            {shops.map((shop) => (
              <RealShopCard key={shop.id} shop={shop} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Store}
            className="mt-8"
            eyebrow={localize("Verified businesses only")}
            title={localize("No shops are available in this area yet.")}
            description={localize(
              "Once a business applies and passes review, its storefront appears here with its own logo, cover image, story and contact details.",
            )}
            action={
              <ButtonLink href="/seller/onboarding">
                <Translation id="Open your shop on Weitrade" />
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            }
          />
        )}
      </div>
    </section>
  );
}
