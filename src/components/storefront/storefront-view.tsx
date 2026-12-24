import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import type { MarketSettings } from "@/lib/shipping";
import { countryName } from "@/lib/markets";
import {
  ChevronRight,
  Clock,
  Globe,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  Store,
} from "lucide-react";
import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";

import { getCategoryDefinition } from "@/config/marketplace";
import { marketplaceCategories as marketplaceCategoriesForFilter } from "@/config/categories";
import { getBrandPalette } from "@/config/shop-theme";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonStyles, Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { PublicProductGrid } from "@/components/storefront/public-product-card";
import { cn } from "@/lib/utils";
import type { PublicProductCard } from "@/lib/data/public-products";
import type { BrandColor, ShopStatus } from "@/types/domain";
import { PUBLIC_SHOP_STATUSES } from "@/types/domain";
import { ShopStatusBadge } from "@/components/shared/status-badge";

/**
 * Fields shared by the public storefront record and the seller's managed shop
 * record. No invented products, prices, ratings or reviews are ever rendered.
 */
export interface StorefrontShop {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string | null;
  brandColor: BrandColor;
  fontFamily: string;
  openingHours: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  status?: ShopStatus;
  addressLine: string | null;
  city: string | null;
  district: string | null;
  country: string;
  currency?: string;
  settings?: MarketSettings;
  contactEmail: string | null;
  contactPhone: string | null;
  contactWhatsapp: string | null;
  websiteUrl: string | null;
}

interface StorefrontViewProps {
  shop: StorefrontShop;
  /**
   * `public` is the live /shop/[slug] page. `preview` embeds the same storefront
   * inside the seller workspace before or after moderation.
   */
  mode: "public" | "preview";
  products?: PublicProductCard[];
  productQuery?: string;
  productCategory?: string | null;
  productSort?: string;
  productPage?: number;
  productPageSize?: number;
  productTotalPages?: number;
  /** Whether the visitor is signed in (enables wishlist actions). */
  signedIn?: boolean;
}

export function StorefrontView({
  shop,
  mode,
  products = [],
  productQuery = "",
  productCategory = null,
  productSort = "newest",
  productPage = 1,
  productTotalPages = 1,
  signedIn = false,
}: StorefrontViewProps) {
  const localize = translator(useLocale());

  const palette = getBrandPalette(shop.brandColor);
  const category = getCategoryDefinition(shop.category);

  const fontStack =
    shop.fontFamily === "dm-sans"
      ? 'var(--font-dm-sans), "DM Sans", ui-sans-serif, system-ui, sans-serif'
      : shop.fontFamily === "inter"
        ? '"Inter", ui-sans-serif, system-ui, sans-serif'
        : shop.fontFamily === "playfair"
          ? '"Playfair Display", ui-serif, Georgia, serif'
          : "var(--font-manrope), Manrope, ui-sans-serif, system-ui, sans-serif";
  const isPublicMode = mode === "public";

  const themeVars = {
    "--shop-primary": palette.primary,
    "--shop-deep": palette.deep,
    "--shop-soft": palette.soft,
    "--shop-on-soft": palette.onSoft,
    "--shop-border": palette.border,
    "--font-display": fontStack,
    fontFamily: fontStack,
  } as CSSProperties;

  const location =
    [
      shop.addressLine,
      shop.district,
      shop.city,
      localize.region(shop.country, countryName(shop.country)),
    ]
      .filter(Boolean)
      .join(", ") || "Location not shared yet";
  const placeLine =
    [
      shop.district,
      shop.city,
      localize.region(shop.country, countryName(shop.country)),
      shop.currency,
    ]
      .filter(Boolean)
      .join(", ") || shop.country;

  const phoneHref = shop.contactPhone
    ? `tel:${shop.contactPhone.replace(/[^\d+]/g, "")}`
    : null;
  const whatsappDigits = shop.contactWhatsapp?.replace(/\D/g, "") ?? "";
  const whatsappHref =
    whatsappDigits.length >= 8 ? `https://wa.me/${whatsappDigits}` : null;
  const hasContact = Boolean(
    shop.contactEmail || phoneHref || whatsappHref || shop.websiteUrl,
  );

  const contactLinkClass = cn(
    buttonStyles({ variant: "secondary", size: "sm" }),
    "w-full justify-start border-[var(--shop-border)] bg-surface text-[var(--shop-deep)] hover:border-[var(--shop-primary)] hover:bg-[var(--shop-soft)]",
  );

  const status = shop.status;
  const layout = shop.settings?.store_layout;
  const isLivePublic = status ? PUBLIC_SHOP_STATUSES.includes(status) : true;

  return (
    <div style={themeVars} className="text-ink">
      {shop.settings?.announcement && (
        <p
          className="wrap-anywhere px-4 py-3 text-center font-bold text-white"
          style={{ backgroundColor: palette.primary }}
        >
          {shop.settings.announcement}
        </p>
      )}
      {isPublicMode ? (
        <div className="container-page pt-5">
          <nav
            aria-label={localize("Breadcrumb")}
            className="flex items-center gap-1.5 text-xs text-muted"
          >
            <Link
              href="/"
              className="rounded font-medium transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
            >
              {localize("Home")}
            </Link>
            <ChevronRight aria-hidden="true" className="size-3.5" />
            <Link
              href="/search"
              className="rounded font-medium transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
            >
              {localize("Shops")}
            </Link>
            <ChevronRight aria-hidden="true" className="size-3.5" />
            <span className="truncate font-medium text-ink-soft">
              {shop.name}
            </span>
          </nav>
        </div>
      ) : null}

      <section
        className="storefront-hero border-b border-line"
        style={{
          background: `linear-gradient(160deg, ${palette.soft} 0%, var(--color-canvas) 78%)`,
        }}
      >
        <div
          className={cn(isPublicMode && "container-page", "pb-8 pt-5 sm:pb-10")}
        >
          <div
            className={
              "relative overflow-hidden rounded-panel border shadow-soft " +
              (layout === "compact"
                ? "h-24 sm:h-32"
                : layout === "gallery"
                  ? "h-60 sm:h-96"
                  : "h-44 sm:h-60 lg:h-72")
            }
            style={{
              borderColor: palette.border,
              backgroundColor: palette.soft,
            }}
          >
            {shop.coverImageUrl ? (
              <Image
                src={shop.coverImageUrl}
                alt={localize.format("{0} cover", [shop.name])}
                fill
                priority={isPublicMode}
                unoptimized
                sizes="(min-width: 1280px) 75rem, 100vw"
                className="object-cover"
              />
            ) : (
              <>
                <div
                  aria-hidden="true"
                  className="dot-grid absolute inset-0 opacity-40"
                />
                <div
                  aria-hidden="true"
                  className="absolute -right-16 -top-24 size-72 rounded-full border"
                  style={{ borderColor: palette.border }}
                />
                <div
                  aria-hidden="true"
                  className="absolute -right-6 -top-12 size-48 rounded-full border opacity-70"
                  style={{ borderColor: palette.primary }}
                />
                <div
                  className="absolute inset-0 flex items-center justify-center"
                  style={{ color: palette.primary }}
                >
                  <Store
                    aria-hidden="true"
                    className="size-14 opacity-60 sm:size-16"
                  />
                </div>
              </>
            )}
            <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
              {isPublicMode && category ? (
                <Badge
                  variant="outline"
                  className="border-transparent bg-surface/90 backdrop-blur"
                  style={{ color: palette.deep, backgroundColor: palette.soft }}
                >
                  {localize(category.name)}
                </Badge>
              ) : null}
              {!isPublicMode ? (
                <Badge variant="dark">{localize("Storefront preview")}</Badge>
              ) : null}
            </div>
          </div>

          <div className="relative -mt-12 px-2 sm:-mt-14 sm:px-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
              {shop.logoUrl ? (
                <Image
                  src={shop.logoUrl}
                  alt={localize.format("{0} logo", [shop.name])}
                  width={112}
                  height={112}
                  unoptimized
                  className="size-24 rounded-3xl border-4 border-canvas bg-surface object-cover shadow-soft sm:size-28"
                />
              ) : (
                <span
                  className="flex size-24 items-center justify-center rounded-3xl border-4 border-canvas font-display text-3xl font-extrabold text-white shadow-soft sm:size-28"
                  style={{ backgroundColor: palette.primary }}
                >
                  {shop.name.slice(0, 2).toUpperCase()}
                </span>
              )}

              <div className="min-w-0 flex-1 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  {status ? <ShopStatusBadge status={status} /> : null}
                  {category ? (
                    <span
                      className="inline-flex items-center rounded-full border px-2.5 py-1 text-[0.6875rem] font-semibold uppercase leading-none tracking-[0.08em]"
                      style={{
                        borderColor: palette.border,
                        backgroundColor: palette.soft,
                        color: palette.onSoft,
                      }}
                    >
                      {localize(category.name)}
                    </span>
                  ) : null}
                </div>
                <h1 className="mt-2 font-display text-[2rem] font-extrabold leading-[1.06] tracking-[-0.04em] text-ink sm:text-4xl">
                  {shop.name}
                </h1>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
                  <MapPin
                    aria-hidden="true"
                    className="size-4 shrink-0"
                    style={{ color: palette.primary }}
                  />
                  <span>{placeLine}</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        className={cn(
          isPublicMode && "container-page",
          "grid gap-8 py-10 sm:py-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10",
        )}
      >
        <div className="min-w-0 space-y-10">
          <div>
            <p
              className="store-label text-[0.6875rem] font-semibold uppercase tracking-[0.16em]"
              style={{ color: palette.primary }}
            >
              {localize("Shop story")}
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-[-0.03em] text-ink">
              {localize("About this shop")}
            </h2>
            <p className="mt-3 max-w-3xl whitespace-pre-line text-[0.9375rem] leading-relaxed text-ink-soft">
              {shop.description ||
                localize(
                  "This shop has not added a description yet. Check back soon to learn more about what they sell.",
                )}
            </p>
          </div>

          <div>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p
                  className="store-label text-[0.6875rem] font-semibold uppercase tracking-[0.16em]"
                  style={{ color: palette.primary }}
                >
                  {category ? localize(category.name) : localize("Catalogue")}
                </p>
                <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-[-0.03em] text-ink">
                  {localize("Products from")} {shop.name}
                </h2>
              </div>
              {isPublicMode ? (
                <Badge variant="outline">
                  {localize("Published products")}
                </Badge>
              ) : (
                <Badge variant="outline">{localize("Preview")}</Badge>
              )}
            </div>

            {isPublicMode ? (
              <form
                method="get"
                action={`/shop/${shop.slug}`}
                className="mb-5 flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3 sm:flex-row sm:items-center"
              >
                <Input
                  name="q"
                  aria-label={localize("Search products in this shop")}
                  type="search"
                  defaultValue={productQuery}
                  placeholder={localize("Search products in this shop")}
                  className="h-10 flex-1"
                />
                <Select
                  name="category"
                  aria-label={localize("Filter by category")}
                  defaultValue={productCategory ?? ""}
                  className="h-10 sm:w-44"
                >
                  <option value="">{localize("All categories")}</option>
                  {marketplaceCategoriesForFilter.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {localize(item.name)}
                    </option>
                  ))}
                </Select>
                <Select
                  name="sort"
                  aria-label={localize("Sort products")}
                  defaultValue={productSort}
                  className="h-10 sm:w-44"
                >
                  <option value="newest">{localize("Newest first")}</option>
                  <option value="price_asc">
                    {localize("Price: low to high")}
                  </option>
                  <option value="price_desc">
                    {localize("Price: high to low")}
                  </option>
                  <option value="name">{localize("Name A–Z")}</option>
                </Select>
                <Button type="submit" variant="secondary" size="sm">
                  {localize("Apply")}
                </Button>
              </form>
            ) : null}

            {products.length > 0 ? (
              <>
                <PublicProductGrid
                  className={
                    layout === "gallery"
                      ? "!grid-cols-1 sm:!grid-cols-2 lg:!grid-cols-3"
                      : undefined
                  }
                  products={products}
                  signedIn={signedIn}
                />
                {productTotalPages > 1 ? (
                  <nav
                    aria-label={localize("Product pages")}
                    className="mt-6 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      {productPage > 1 ? (
                        <ButtonLink
                          href={`/shop/${shop.slug}?${new URLSearchParams({
                            ...(productQuery ? { q: productQuery } : {}),
                            ...(productCategory
                              ? { category: productCategory }
                              : {}),
                            ...(productSort !== "newest"
                              ? { sort: productSort }
                              : {}),
                            page: String(productPage - 1),
                          }).toString()}`}
                          variant="secondary"
                          size="sm"
                        >
                          {localize("Previous")}
                        </ButtonLink>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted">
                      {localize("Page")} {productPage} {localize("of")}{" "}
                      {productTotalPages}
                    </p>
                    <div>
                      {productPage < productTotalPages ? (
                        <ButtonLink
                          href={`/shop/${shop.slug}?${new URLSearchParams({
                            ...(productQuery ? { q: productQuery } : {}),
                            ...(productCategory
                              ? { category: productCategory }
                              : {}),
                            ...(productSort !== "newest"
                              ? { sort: productSort }
                              : {}),
                            page: String(productPage + 1),
                          }).toString()}`}
                          variant="secondary"
                          size="sm"
                        >
                          {localize("Next")}
                        </ButtonLink>
                      ) : null}
                    </div>
                  </nav>
                ) : null}
              </>
            ) : (
              <EmptyState
                icon={Package}
                eyebrow={localize("Products")}
                title={localize("No products to show yet")}
                description={
                  isPublicMode
                    ? productQuery || productCategory
                      ? localize(
                          "No published products match these filters. Try a different search or category.",
                        )
                      : localize(
                          "This shop has not published any products yet. We do not show placeholder stock.",
                        )
                    : localize(
                        "This shop has no published products yet. The preview shows only the real storefront details saved for this shop — no sample products, prices or reviews.",
                      )
                }
                action={
                  isPublicMode ? (
                    <ButtonLink href="/products" variant="secondary">
                      <Translation id="Browse all products" />
                    </ButtonLink>
                  ) : (
                    <ButtonLink
                      href={`/seller/shops/${shop.id}/edit`}
                      variant="secondary"
                    >
                      <Translation id="Back to shop editor" />
                    </ButtonLink>
                  )
                }
              />
            )}
          </div>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardBody>
              <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                {localize("Shop details")}
              </h2>

              <div className="mt-5 flex items-start gap-3">
                <span
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset"
                  style={{
                    backgroundColor: palette.soft,
                    color: palette.primary,
                    borderColor: palette.border,
                  }}
                >
                  <MapPin aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Location")}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                    {location}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-3">
                <span
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset"
                  style={{
                    backgroundColor: palette.soft,
                    color: palette.primary,
                    borderColor: palette.border,
                  }}
                >
                  <Clock aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                    {localize("Opening hours")}
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                    {shop.openingHours ||
                      localize("Opening hours not shared yet.")}
                  </p>
                </div>
              </div>

              <div className="mt-5 border-t border-line pt-5">
                <h3 className="font-display text-base font-bold tracking-[-0.015em] text-ink">
                  {localize("Contact the shop")}
                </h3>

                {hasContact ? (
                  <div className="mt-3 space-y-2">
                    {shop.contactEmail ? (
                      <a
                        href={`mailto:${shop.contactEmail}`}
                        className={contactLinkClass}
                      >
                        <Mail aria-hidden="true" className="size-4 shrink-0" />
                        <span className="truncate">
                          {localize("Email the shop")}
                        </span>
                      </a>
                    ) : null}

                    {phoneHref && shop.contactPhone ? (
                      <a href={phoneHref} className={contactLinkClass}>
                        <Phone aria-hidden="true" className="size-4 shrink-0" />
                        <span className="truncate">{shop.contactPhone}</span>
                      </a>
                    ) : null}

                    {whatsappHref && shop.contactWhatsapp ? (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={contactLinkClass}
                      >
                        <MessageSquare
                          aria-hidden="true"
                          className="size-4 shrink-0"
                        />
                        <span className="truncate">
                          {localize("WhatsApp the shop")}
                        </span>
                      </a>
                    ) : null}

                    {shop.websiteUrl ? (
                      <a
                        href={shop.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={contactLinkClass}
                      >
                        <Globe aria-hidden="true" className="size-4 shrink-0" />
                        <span className="truncate">
                          {localize("Visit website")}
                        </span>
                      </a>
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {localize("This shop has not shared contact details yet.")}
                  </p>
                )}
              </div>
            </CardBody>
          </Card>

          {isPublicMode ? (
            <Alert variant="info" title={localize("Approved storefront")}>
              {localize(
                "Weitrade administrators review a shop before it can appear here. Only approved and active shops are visible to the public.",
              )}
            </Alert>
          ) : (
            <Alert
              variant={isLivePublic ? "success" : "info"}
              title={
                isLivePublic
                  ? localize("Live on the public marketplace")
                  : localize("Private preview")
              }
            >
              {isLivePublic
                ? localize(
                    "Customers can find this shop at its public address.",
                  )
                : localize(
                    "Only you, your shop team and administrators can see this shop until it is approved and activated.",
                  )}
              <span className="mt-1.5 block break-all text-xs">
                {localize("Public address: /shop/")}
                {shop.slug}
              </span>
            </Alert>
          )}
        </aside>
      </section>
    </div>
  );
}
