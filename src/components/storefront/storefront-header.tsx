import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import Image from "next/image";
import {
  BadgeCheck,
  Globe,
  Heart,
  LayoutGrid,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  ShieldCheck,
  Store,
} from "lucide-react";

import { getCategoryDefinition } from "@/config/marketplace";
import { ShopStatusBadge } from "@/components/shared/status-badge";
import { StorefrontShareButton } from "@/components/storefront/storefront-share-button";
import { FollowShopButton } from "@/components/storefront/follow-button";
import { cn } from "@/lib/utils";
import type { BrandColor, ShopStatus } from "@/types/domain";
import { countryName } from "@/lib/markets";

interface StorefrontHeaderProps {
  shop: {
    id?: string;
    slug?: string;
    name: string;
    category: string | null;
    logoUrl: string | null;
    coverImageUrl: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    contactWhatsapp: string | null;
    websiteUrl: string | null;
    addressLine: string | null;
    city: string | null;
    district: string | null;
    country: string;
    status?: ShopStatus;
    brandColor?: BrandColor;
    settings?: { store_layout?: string } | null;
  };
  mode: "public" | "preview";
  productCount: number;
  categoryCount: number;
  signedIn?: boolean;
  followingShop?: boolean;
  shopFollowers?: number;
}

/**
 * Storefront header card: cover banner, overlapping logo, shop identity,
 * location, optional share button and the primary contact action.
 */
export function StorefrontHeader({
  shop,
  mode,
  productCount,
  categoryCount,
  signedIn = false,
  followingShop = false,
  shopFollowers = 0,
}: StorefrontHeaderProps) {
  const localize = translator(useLocale());
  const isPublicMode = mode === "public";
  const category = getCategoryDefinition(shop.category);
  const layout = shop.settings?.store_layout;
  const status = shop.status;

  const heroLocation =
    [
      shop.district,
      shop.city,
      localize.region(shop.country, countryName(shop.country)),
    ]
      .filter(Boolean)
      .join(", ") || localize.region(shop.country, countryName(shop.country));

  const phoneHref = shop.contactPhone
    ? `tel:${shop.contactPhone.replace(/[^\d+]/g, "")}`
    : null;
  const whatsappDigits = shop.contactWhatsapp?.replace(/\D/g, "") ?? "";
  const whatsappHref =
    whatsappDigits.length >= 8 ? `https://wa.me/${whatsappDigits}` : null;

  const primaryContact = whatsappHref
    ? {
        href: whatsappHref,
        label: localize("WhatsApp the shop"),
        icon: MessageSquare,
        external: true,
      }
    : shop.contactEmail
      ? {
          href: `mailto:${shop.contactEmail}`,
          label: localize("Email the shop"),
          icon: Mail,
          external: false,
        }
      : phoneHref && shop.contactPhone
        ? {
            href: phoneHref,
            label: shop.contactPhone,
            icon: Phone,
            external: false,
          }
        : shop.websiteUrl
          ? {
              href: shop.websiteUrl,
              label: localize("Visit website"),
              icon: Globe,
              external: true,
            }
          : null;

  return (
    <section
      className="storefront-hero border-b border-[var(--shop-border)]"
      style={{
        background:
          "linear-gradient(180deg, var(--shop-soft) 0%, var(--color-canvas) 100%)",
      }}
    >
      <div
        className={cn(
          isPublicMode && "container-page",
          "pb-8 pt-5 sm:pb-10",
        )}
      >
        <div className="overflow-hidden rounded-[1.25rem] border border-[var(--shop-border)] bg-surface shadow-[0_28px_70px_-45px_rgba(7,86,185,0.55)]">
          <div
            className={cn(
              "relative overflow-hidden",
              layout === "compact"
                ? "h-28 sm:h-36"
                : layout === "gallery"
                  ? "h-48 sm:h-64 lg:h-72"
                  : "h-40 sm:h-56 lg:h-64",
            )}
            style={{ backgroundColor: "var(--shop-soft)" }}
          >
            {shop.coverImageUrl ? (
              <Image
                src={shop.coverImageUrl}
                alt={localize.format("{0} cover", [shop.name])}
                fill
                priority={isPublicMode}
                unoptimized
                sizes="(min-width: 1280px) 75rem, 100vw"
                className="object-cover object-center"
              />
            ) : (
              <div
                aria-hidden="true"
                className="noise-panel absolute inset-0"
              >
                <div className="dot-grid-light absolute inset-0 opacity-30" />
                <div className="absolute -right-16 -top-20 size-72 rounded-full border border-white/15" />
                <div className="absolute -right-4 -top-10 size-48 rounded-full border border-white/10" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Store className="size-14 text-white/45 sm:size-16" />
                </div>
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#041c49]/70 via-[#041c49]/10 to-transparent"
            />

            <div className="absolute inset-x-3 top-3 z-10 flex flex-wrap items-start justify-between gap-2 sm:inset-x-5 sm:top-5">
              {isPublicMode && category ? (
                <span className="inline-flex items-center rounded-full border border-white/50 bg-white/95 px-3 py-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.1em] text-[#063B80] shadow-sm backdrop-blur">
                  {localize(category.name)}
                </span>
              ) : null}
              {isPublicMode ? (
                <StorefrontShareButton
                  shopName={shop.name}
                  onCover
                  className="ml-auto"
                />
              ) : null}
            </div>
          </div>

          <div className="px-4 pb-5 sm:px-7 sm:pb-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
              <div className="flex min-w-0 flex-col items-start gap-3 sm:flex-row sm:items-end sm:gap-5">
                {shop.logoUrl ? (
                  <Image
                    src={shop.logoUrl}
                    alt={localize.format("{0} logo", [shop.name])}
                    width={112}
                    height={112}
                    unoptimized
                    className="relative z-10 -mt-10 size-20 shrink-0 rounded-2xl border-4 border-surface bg-surface object-cover shadow-[0_14px_34px_-16px_rgba(6,59,128,0.55)] sm:-mt-12 sm:size-24"
                  />
                ) : (
                  <span
                    className="relative z-10 -mt-10 flex size-20 shrink-0 items-center justify-center rounded-2xl border-4 border-surface font-display text-2xl font-extrabold text-white shadow-[0_14px_34px_-16px_rgba(6,59,128,0.55)] sm:-mt-12 sm:size-24 sm:text-3xl"
                    style={{ backgroundColor: "var(--shop-primary)" }}
                  >
                    {shop.name.slice(0, 2).toUpperCase()}
                  </span>
                )}

                <div className="min-w-0 pb-0.5 sm:pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {isPublicMode ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.6875rem] font-bold uppercase leading-none tracking-[0.08em]"
                        style={{
                          backgroundColor: "var(--shop-soft)",
                          color: "var(--shop-deep)",
                        }}
                      >
                        <BadgeCheck aria-hidden="true" className="size-3.5" />
                        {localize("Verified shop")}
                      </span>
                    ) : status ? (
                      <ShopStatusBadge status={status} />
                    ) : null}
                    {!isPublicMode && category ? (
                      <span
                        className="inline-flex items-center rounded-full border px-2.5 py-1 text-[0.6875rem] font-semibold uppercase leading-none tracking-[0.08em]"
                        style={{
                          borderColor: "var(--shop-border)",
                          backgroundColor: "var(--shop-soft)",
                          color: "var(--shop-deep)",
                        }}
                      >
                        {localize(category.name)}
                      </span>
                    ) : null}
                  </div>
                  <h1 className="mt-2 font-display text-[1.75rem] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--shop-ink)] wrap-anywhere sm:text-4xl">
                    {shop.name}
                  </h1>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
                    <MapPin
                      aria-hidden="true"
                      className="size-4 shrink-0 text-[var(--shop-primary)]"
                    />
                    <span className="min-w-0">{heroLocation}</span>
                  </p>
                </div>
              </div>

              {isPublicMode && shop.id && shop.slug ? (
                <FollowShopButton
                  shopId={shop.id}
                  slug={shop.slug}
                  signedIn={signedIn}
                  following={followingShop}
                  followerCount={shopFollowers}
                  className="w-full sm:w-auto"
                />
              ) : null}

              {isPublicMode && primaryContact ? (
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <a
                    href={primaryContact.href}
                    {...(primaryContact.external
                      ? {
                          target: "_blank",
                          rel: "noopener noreferrer",
                        }
                      : {})}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(7,86,185,0.7)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D83E8] focus-visible:ring-offset-2 sm:w-auto"
                    style={{ backgroundColor: "var(--shop-primary)" }}
                  >
                    <primaryContact.icon
                      aria-hidden="true"
                      className="size-4"
                    />
                    {primaryContact.label}
                  </a>
                </div>
              ) : null}
            </div>

            {isPublicMode ? (
              <div
                className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-4 text-sm text-ink-soft"
                style={{ borderColor: "var(--shop-border)" }}
              >
                <span className="inline-flex items-center gap-2">
                  <Package
                    aria-hidden="true"
                    className="size-4 text-[var(--shop-primary)]"
                  />
                  {productCount === 1
                    ? localize("1 product")
                    : localize.format("{0} products", [productCount])}
                </span>
                {shopFollowers > 0 ? (
                  <span className="inline-flex items-center gap-2">
                    <Heart aria-hidden="true" className="size-4 text-[var(--shop-primary)]" />
                    {shopFollowers === 1
                      ? localize("1 follower")
                      : localize.format("{0} followers", [shopFollowers])}
                  </span>
                ) : null}
                {categoryCount > 0 ? (
                  <span className="inline-flex items-center gap-2">
                    <LayoutGrid
                      aria-hidden="true"
                      className="size-4 text-[var(--shop-primary)]"
                    />
                    {categoryCount === 1
                      ? localize("1 category")
                      : localize.format("{0} categories", [categoryCount])}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck
                    aria-hidden="true"
                    className="size-4 text-[var(--shop-primary)]"
                  />
                  {localize("Reviewed by Weitrade")}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
