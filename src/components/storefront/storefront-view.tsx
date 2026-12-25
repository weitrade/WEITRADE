import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import type { MarketSettings } from "@/lib/shipping";
import { money, countryName } from "@/lib/markets";
import {
  ChevronRight,
  Clock,
  Globe,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  PackageSearch,
  Phone,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Truck,
  X,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";

import { getCategoryDefinition } from "@/config/marketplace";
import { getCategoryBySlug } from "@/config/categories";
import { marketplaceCategories as marketplaceCategoriesForFilter } from "@/config/categories";
import { STOREFRONT_THEME } from "@/config/shop-theme";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles, ButtonLink } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StorefrontHeader } from "@/components/storefront/storefront-header";
import { FollowSellerButton } from "@/components/storefront/follow-button";
import {
  StorefrontProductCard,
  StorefrontProductGrid,
} from "@/components/storefront/storefront-product-card";
import { cn } from "@/lib/utils";
import type { PublicProductCard } from "@/lib/data/public-products";
import type { BrandColor, ShopStatus } from "@/types/domain";
import { PUBLIC_SHOP_STATUSES } from "@/types/domain";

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

export interface ShopCategoryCount {
  category: string;
  count: number;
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
  /** Total published products in this shop (not only the current page). */
  totalProducts?: number;
  /** Published product counts per category. */
  categories?: ShopCategoryCount[];
  /** Newest published products shown in the default storefront view. */
  newArrivals?: PublicProductCard[];
  /** Products ranked by real non-cancelled order units. */
  bestSellers?: PublicProductCard[];
  /** Signed-in visitor state for shop follows. */
  shopFollowers?: number;
  followingShop?: boolean;
  /** Approved seller behind this shop, if any. */
  sellerFollow?: {
    id: string;
    name: string;
    followers: number;
    following: boolean;
  } | null;
}

const SORT_LABELS: Record<string, string> = {
  newest: "Newest first",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
  name: "Name A–Z",
};

function DetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <span
        className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl"
        style={{
          backgroundColor: "var(--shop-soft)",
          color: "var(--shop-primary)",
        }}
      >
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
          {label}
        </p>
        <div className="mt-0.5 text-sm leading-relaxed text-ink-soft">
          {children}
        </div>
      </div>
    </div>
  );
}

function ProductRail({
  products,
  signedIn,
  badge,
}: {
  products: PublicProductCard[];
  signedIn: boolean;
  badge: "new" | "best_seller";
}) {
  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0">
      {products.map((product) => (
        <div
          key={product.id}
          className="w-[68%] max-w-[260px] shrink-0 snap-start sm:w-auto sm:max-w-none"
        >
          <StorefrontProductCard
            product={product}
            signedIn={signedIn}
            badge={badge}
            className="h-full"
          />
        </div>
      ))}
    </div>
  );
}

export function StorefrontView({
  shop,
  mode,
  products = [],
  productQuery = "",
  productCategory = null,
  productSort = "newest",
  productPage = 1,
  productPageSize = 12,
  productTotalPages = 1,
  signedIn = false,
  totalProducts,
  categories = [],
  newArrivals = [],
  bestSellers = [],
  shopFollowers = 0,
  followingShop = false,
  sellerFollow = null,
}: StorefrontViewProps) {
  const localize = translator(useLocale());

  const theme = STOREFRONT_THEME;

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
    "--shop-primary": theme.primary,
    "--shop-deep": theme.deep,
    "--shop-accent": theme.accent,
    "--shop-soft": theme.soft,
    "--shop-on-soft": theme.onSoft,
    "--shop-border": theme.border,
    "--shop-ink": theme.ink,
    "--shop-canvas": theme.canvas,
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
      .join(", ") || localize("Location not shared yet");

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
    buttonStyles({ variant: "secondary", size: "md" }),
    "w-full justify-start border-[var(--shop-border)] bg-surface text-[var(--shop-deep)] hover:border-[var(--shop-accent)] hover:bg-[var(--shop-soft)]",
  );

  const showProductFilters =
    isPublicMode &&
    (products.length > 0 ||
      Boolean(productQuery) ||
      Boolean(productCategory) ||
      productSort !== "newest");

  const isDefaultView =
    !productQuery &&
    !productCategory &&
    productSort === "newest" &&
    productPage === 1;
  const total = totalProducts ?? products.length;
  const activeFilters = Boolean(
    productQuery || productCategory || productSort !== "newest",
  );
  const startItem = total === 0 ? 0 : (productPage - 1) * productPageSize + 1;
  const endItem = Math.min(total, startItem + products.length - 1);

  const currency = shop.currency ?? "RWF";
  const feeText = (fee: number | null | undefined) =>
    fee == null
      ? localize("Quote separately")
      : fee === 0
        ? localize("Free shipping")
        : money(fee, currency);

  const status = shop.status;
  const isLivePublic = status ? PUBLIC_SHOP_STATUSES.includes(status) : true;

  const pageHref = (page: number) =>
    `/shop/${shop.slug}?${new URLSearchParams({
      ...(productQuery ? { q: productQuery } : {}),
      ...(productCategory ? { category: productCategory } : {}),
      ...(productSort !== "newest" ? { sort: productSort } : {}),
      page: String(page),
    }).toString()}#catalogue`;

  return (
    <div
      style={themeVars}
      className="storefront-shell text-[var(--shop-ink)]"
    >
      {shop.settings?.announcement && (
        <p
          className="wrap-anywhere px-4 py-3 text-center text-sm font-semibold text-white"
          style={{ backgroundColor: "var(--shop-primary)" }}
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
              className="rounded font-semibold transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--shop-accent)]"
            >
              {localize("Home")}
            </Link>
            <ChevronRight aria-hidden="true" className="size-3.5" />
            <Link
              href="/search"
              className="rounded font-semibold transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--shop-accent)]"
            >
              {localize("Shops")}
            </Link>
            <ChevronRight aria-hidden="true" className="size-3.5" />
            <span className="truncate font-semibold text-ink">
              {shop.name}
            </span>
          </nav>
        </div>
      ) : null}

      <StorefrontHeader
        shop={shop}
        mode={mode}
        productCount={total}
        categoryCount={categories.length}
        signedIn={signedIn}
        followingShop={followingShop}
        shopFollowers={shopFollowers}
      />

      <section
        className={cn(
          isPublicMode && "container-page",
          !isPublicMode && "px-4 pb-8 sm:px-6",
          "grid gap-8 py-9 sm:py-11 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-10",
        )}
      >
        <div className="min-w-0 space-y-9">
          {shop.description || !isPublicMode ? (
            <div>
              <p
                className="text-[0.6875rem] font-bold uppercase tracking-[0.16em]"
                style={{ color: "var(--shop-primary)" }}
              >
                {localize("Shop overview")}
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-[-0.03em] text-[var(--shop-ink)]">
                {localize("About this shop")}
              </h2>
              <p className="mt-3 max-w-3xl whitespace-pre-line text-[0.9375rem] leading-relaxed text-ink-soft">
                {shop.description ||
                  localize(
                    "This shop has not added a description yet. Check back soon to learn more about what they sell.",
                  )}
              </p>
            </div>
          ) : null}

          {categories.length > 0 ? (
            <section aria-labelledby="shop-categories-heading">
              <div className="mb-4">
                <p
                  className="text-[0.6875rem] font-bold uppercase tracking-[0.16em]"
                  style={{ color: "var(--shop-primary)" }}
                >
                  {localize("Product categories")}
                </p>
                <h2
                  id="shop-categories-heading"
                  className="mt-1.5 font-display text-2xl font-extrabold tracking-[-0.03em] text-[var(--shop-ink)]"
                >
                  {localize("Browse by category")}
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {categories.map((item) => {
                  const definition = getCategoryDefinition(item.category);
                  const Icon = getCategoryBySlug(item.category)?.icon ?? Tag;
                  const active = productCategory === item.category;
                  return (
                    <Link
                      key={item.category}
                      href={`/shop/${shop.slug}?category=${encodeURIComponent(item.category)}#catalogue`}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "group flex min-w-0 items-center gap-3 rounded-xl border bg-surface p-3 transition duration-200 hover:-translate-y-0.5 hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--shop-accent)]",
                        active
                          ? "border-[var(--shop-primary)] shadow-soft ring-1 ring-[var(--shop-primary)]"
                          : "border-[var(--shop-border)] hover:border-[var(--shop-accent)]",
                      )}
                    >
                      <span
                        className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors group-hover:brightness-95"
                        style={{
                          backgroundColor: "var(--shop-soft)",
                          color: "var(--shop-primary)",
                        }}
                      >
                        <Icon aria-hidden="true" className="size-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="line-clamp-2 text-sm font-bold leading-tight text-[var(--shop-ink)]">
                          {localize(definition?.name ?? item.category)}
                        </span>
                        <span className="block text-xs text-muted">
                          {item.count === 1
                            ? localize("1 product")
                            : localize.format("{0} products", [item.count])}
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ) : null}

          {isPublicMode &&
          isDefaultView &&
          newArrivals.length > 0 ? (
            <section aria-labelledby="new-arrivals-heading">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p
                    className="text-[0.6875rem] font-bold uppercase tracking-[0.16em]"
                    style={{ color: "var(--shop-primary)" }}
                  >
                    {localize("Fresh in store")}
                  </p>
                  <h2
                    id="new-arrivals-heading"
                    className="mt-1.5 font-display text-2xl font-extrabold tracking-[-0.03em] text-[var(--shop-ink)]"
                  >
                    {localize("New arrivals")}
                  </h2>
                </div>
                <Link
                  href={`/shop/${shop.slug}#catalogue`}
                  className="text-sm font-semibold text-[var(--shop-primary)] underline-offset-4 hover:underline"
                >
                  {localize("View all products")}
                </Link>
              </div>
              <ProductRail
                products={newArrivals}
                signedIn={signedIn}
                badge="new"
              />
            </section>
          ) : null}

          {isDefaultView && bestSellers.length > 0 ? (
            <section aria-labelledby="best-sellers-heading">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p
                    className="text-[0.6875rem] font-bold uppercase tracking-[0.16em]"
                    style={{ color: "var(--shop-primary)" }}
                  >
                    {localize("Popular right now")}
                  </p>
                  <h2
                    id="best-sellers-heading"
                    className="mt-1.5 font-display text-2xl font-extrabold tracking-[-0.03em] text-[var(--shop-ink)]"
                  >
                    {localize("Best sellers")}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {localize("Based on real shop orders.")}
                  </p>
                </div>
                <Link
                  href={`/shop/${shop.slug}#catalogue`}
                  className="text-sm font-semibold text-[var(--shop-primary)] underline-offset-4 hover:underline"
                >
                  {localize("View all products")}
                </Link>
              </div>
              <ProductRail
                products={bestSellers}
                signedIn={signedIn}
                badge="best_seller"
              />
            </section>
          ) : null}

          <section id="catalogue" aria-labelledby="catalogue-heading" className="scroll-mt-28">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p
                  className="text-[0.6875rem] font-bold uppercase tracking-[0.16em]"
                  style={{ color: "var(--shop-primary)" }}
                >
                  {localize("Shop catalogue")}
                </p>
                <h2
                  id="catalogue-heading"
                  className="mt-1.5 font-display text-2xl font-extrabold tracking-[-0.03em] text-[var(--shop-ink)] wrap-anywhere sm:text-[1.75rem]"
                >
                  {localize("Products from")} {shop.name}
                </h2>
              </div>
              {isPublicMode && products.length > 0 ? (
                <p className="text-sm font-medium text-muted">
                  {total === 1
                    ? localize("1 product")
                    : localize.format("{0} products", [total])}
                </p>
              ) : null}
            </div>

            {showProductFilters ? (
              <form
                method="get"
                action={`/shop/${shop.slug}`}
                role="search"
                aria-label={localize("Search and filter products")}
                className="mt-4 rounded-2xl border border-[var(--shop-border)] bg-surface p-3 shadow-soft sm:p-4"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
                  <label className="min-w-0 flex-1">
                    <span className="mb-1 block text-xs font-semibold text-ink-soft">
                      {localize("Search in this shop")}
                    </span>
                    <span className="relative block">
                      <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                      />
                      <Input
                        name="q"
                        type="search"
                        defaultValue={productQuery}
                        placeholder={localize("Search products by name")}
                        className="h-11 pl-9"
                      />
                    </span>
                  </label>
                  <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:flex lg:items-end">
                    <label className="min-w-0 lg:w-40">
                      <span className="mb-1 block text-xs font-semibold text-ink-soft">
                        {localize("Category")}
                      </span>
                      <Select
                        name="category"
                        defaultValue={productCategory ?? ""}
                        className="h-11"
                      >
                        <option value="">{localize("All categories")}</option>
                        {marketplaceCategoriesForFilter.map((item) => (
                          <option key={item.slug} value={item.slug}>
                            {localize(item.name)}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <label className="min-w-0 lg:w-44">
                      <span className="mb-1 block text-xs font-semibold text-ink-soft">
                        {localize("Sort by")}
                      </span>
                      <Select
                        name="sort"
                        defaultValue={productSort}
                        className="h-11"
                      >
                        <option value="newest">
                          {localize("Newest first")}
                        </option>
                        <option value="price_asc">
                          {localize("Price: low to high")}
                        </option>
                        <option value="price_desc">
                          {localize("Price: high to low")}
                        </option>
                        <option value="name">{localize("Name A–Z")}</option>
                      </Select>
                    </label>
                  </div>
                  <Button
                    type="submit"
                    size="md"
                    className="h-11 w-full shrink-0 hover:brightness-110 lg:w-auto"
                    style={{ backgroundColor: "var(--shop-primary)" }}
                  >
                    <SlidersHorizontal
                      aria-hidden="true"
                      className="size-4"
                    />
                    {localize("Apply")}
                  </Button>
                </div>

                {activeFilters ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    {productQuery ? (
                      <span
                        className="inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold"
                        style={{
                          borderColor: "var(--shop-border)",
                          backgroundColor: "var(--shop-soft)",
                          color: "var(--shop-deep)",
                        }}
                      >
                        <span className="truncate">“{productQuery}”</span>
                      </span>
                    ) : null}
                    {productCategory ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold"
                        style={{
                          borderColor: "var(--shop-border)",
                          backgroundColor: "var(--shop-soft)",
                          color: "var(--shop-deep)",
                        }}
                      >
                        {localize(
                          getCategoryDefinition(productCategory)?.name ??
                            productCategory,
                        )}
                      </span>
                    ) : null}
                    {productSort !== "newest" ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold"
                        style={{
                          borderColor: "var(--shop-border)",
                          backgroundColor: "var(--shop-soft)",
                          color: "var(--shop-deep)",
                        }}
                      >
                        {localize(SORT_LABELS[productSort] ?? productSort)}
                      </span>
                    ) : null}
                    <Link
                      href={`/shop/${shop.slug}#catalogue`}
                      className="inline-flex min-h-8 items-center gap-1 font-semibold text-[var(--shop-primary)] underline-offset-4 hover:underline"
                    >
                      <X aria-hidden="true" className="size-3.5" />
                      {localize("Clear filters")}
                    </Link>
                  </div>
                ) : null}
              </form>
            ) : null}

            {products.length > 0 ? (
              <>
                <p className="mt-4 text-xs text-muted" role="status">
                  {localize.format("Showing {0}–{1} of {2} products", [
                    startItem,
                    endItem,
                    total,
                  ])}
                </p>
                <StorefrontProductGrid
                  className="mt-3"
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
                          href={pageHref(productPage - 1)}
                          variant="secondary"
                          size="sm"
                        >
                          {localize("Previous")}
                        </ButtonLink>
                      ) : null}
                    </div>
                    <p className="text-xs font-medium text-muted">
                      {localize("Page")} {productPage} {localize("of")}{" "}
                      {productTotalPages}
                    </p>
                    <div>
                      {productPage < productTotalPages ? (
                        <ButtonLink
                          href={pageHref(productPage + 1)}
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
              <div
                role="status"
                className="mt-4 flex flex-col gap-4 rounded-2xl border border-dashed border-[var(--shop-border)] bg-surface p-5 sm:flex-row sm:items-center sm:p-6"
              >
                <span
                  className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl"
                  style={{
                    backgroundColor: "var(--shop-soft)",
                    color: "var(--shop-primary)",
                  }}
                >
                  {activeFilters ? (
                    <PackageSearch aria-hidden="true" className="size-6" />
                  ) : (
                    <Package aria-hidden="true" className="size-6" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-bold tracking-[-0.02em] text-[var(--shop-ink)]">
                    {activeFilters
                      ? localize("No products match these filters")
                      : localize("No products to show yet")}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {isPublicMode
                      ? activeFilters
                        ? localize(
                            "No published products match these filters. Try a different search or category.",
                          )
                        : localize(
                            "This shop has not published any products yet. We do not show placeholder stock.",
                          )
                      : localize(
                          "This shop has no published products yet. The preview shows only the real storefront details saved for this shop — no sample products, prices or reviews.",
                        )}
                  </p>
                </div>
                {isPublicMode ? (
                  activeFilters ? (
                    <ButtonLink
                      href={`/shop/${shop.slug}`}
                      variant="secondary"
                      size="sm"
                      className="shrink-0"
                    >
                      <X aria-hidden="true" className="size-4" />
                      {localize("Clear filters")}
                    </ButtonLink>
                  ) : (
                    <ButtonLink
                      href="/products"
                      variant="secondary"
                      size="sm"
                      className="shrink-0"
                    >
                      {localize("Browse all products")}
                    </ButtonLink>
                  )
                ) : (
                  <ButtonLink
                    href={`/seller/shops/${shop.id}/edit`}
                    variant="secondary"
                    size="sm"
                    className="shrink-0"
                  >
                    {localize("Back to shop editor")}
                  </ButtonLink>
                )}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <div className="overflow-hidden rounded-2xl border border-[var(--shop-border)] bg-surface shadow-soft">
            <div
              className="border-b px-5 py-4"
              style={{
                borderColor: "var(--shop-border)",
                background:
                  "linear-gradient(180deg, var(--shop-soft) 0%, transparent 100%)",
              }}
            >
              <p
                className="text-[0.6875rem] font-bold uppercase tracking-[0.14em]"
                style={{ color: "var(--shop-primary)" }}
              >
                {localize("Shop information")}
              </p>
              <h2 className="mt-1 font-display text-lg font-extrabold tracking-[-0.02em] text-[var(--shop-ink)]">
                {localize("Shop details")}
              </h2>
            </div>

            <div className="space-y-4 px-5 py-5">
              <DetailRow icon={MapPin} label={localize("Location")}>
                {location}
              </DetailRow>

              <DetailRow icon={Clock} label={localize("Opening hours")}>
                <span className="whitespace-pre-line">
                  {shop.openingHours ||
                    localize("Opening hours not shared yet.")}
                </span>
              </DetailRow>

              <DetailRow icon={Truck} label={localize("Delivery")}>
                {shop.settings ? (
                  <span className="block space-y-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <span>
                        {localize.region(
                          shop.country,
                          countryName(shop.country),
                        )}
                      </span>
                      <strong className="font-semibold text-ink">
                        {feeText(shop.settings.domestic_fee)}
                      </strong>
                    </span>
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <span>{localize("International")}</span>
                      <strong className="font-semibold text-ink">
                        {!shop.settings.international_enabled
                          ? localize("Destination unavailable")
                          : feeText(shop.settings.international_fee)}
                      </strong>
                    </span>
                  </span>
                ) : (
                  localize("Delivery details not shared yet.")
                )}
              </DetailRow>
            </div>

            <div
              className="border-t px-5 py-5"
              style={{ borderColor: "var(--shop-border)" }}
            >
              <h3 className="font-display text-base font-bold tracking-[-0.015em] text-[var(--shop-ink)]">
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
          </div>

          {sellerFollow ? (
            <div className="overflow-hidden rounded-2xl border border-[var(--shop-border)] bg-surface p-5 shadow-soft">
              <p className="text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-[var(--shop-primary)]">
                {localize("Sold by")}
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-[var(--shop-ink)]">
                {sellerFollow.name}
              </h3>
              <p className="mt-1 text-xs text-muted">
                {sellerFollow.followers === 1
                  ? localize("1 follower")
                  : localize.format("{0} followers", [sellerFollow.followers])}
              </p>
              <div className="mt-3">
                <FollowSellerButton
                  sellerId={sellerFollow.id}
                  signedIn={signedIn}
                  following={sellerFollow.following}
                  followerCount={sellerFollow.followers}
                  nextPath={`/shop/${shop.slug}`}
                />
              </div>
            </div>
          ) : null}

          {isPublicMode ? (
            <div
              className="flex gap-3 rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--shop-soft)",
                borderColor: "var(--shop-border)",
              }}
            >
              <ShieldCheck
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-[var(--shop-primary)]"
              />
              <div>
                <p className="text-sm font-bold text-[var(--shop-ink)]">
                  {localize("Verified by Weitrade")}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                  {localize(
                    "Every shop is reviewed before it goes live. Contact the seller directly to confirm stock, delivery or pickup.",
                  )}
                </p>
              </div>
            </div>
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
