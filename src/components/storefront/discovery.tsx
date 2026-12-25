import { DiscoveryForm } from "./discovery-form";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { useLocale } from "next-intl";
import { T, SearchInput } from "@/components/preferences";
import { countries, currencies, regions, countryName } from "@/lib/markets";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  PackageSearch,
  RotateCw,
  Search,
  X,
  Store,
} from "lucide-react";
import { getCategoryBySlug, marketplaceCategories } from "@/config/categories";
import {
  RealShopCard,
  shopGridClass,
} from "@/components/home/featured-shops";
import { Button, buttonStyles } from "@/components/ui/button";
import { getAuthContext } from "@/lib/auth/session";
import { getPublicProducts } from "@/lib/data/public-products";
import { searchPublicShops } from "@/lib/data/shops";
import { discoveryUrl, type DiscoveryState } from "@/lib/products/discovery";
import {
  normalizePublicProductQuery,
  PUBLIC_PRODUCT_SORTS,
  publicProductSortLabel,
} from "@/lib/products/public-query";
import { PublicProductGrid } from "./public-product-card";

export interface DiscoveryProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function Pages({
  label,
  page,
  pages,
  href,
}: {
  label: string;
  page: number;
  pages: number;
  href: (page: number) => string;
}) {
  const localize = translator(useLocale());

  if (page === 1 && pages <= 1) return null;
  return (
    <nav
      aria-label={localize(label)}
      className="mt-3 flex flex-wrap items-center justify-between gap-x-3 text-sm"
    >
      {page > 1 ? (
        <Link className="market-link" href={href(page > pages ? 1 : page - 1)}>
          <ArrowLeft size={16} aria-hidden="true" />{" "}
          {page > pages ? localize("First page") : localize("Previous")}
        </Link>
      ) : (
        <span />
      )}
      {page <= pages && (
        <span>
          {localize("Page")} {page} {localize("of")} {pages}
        </span>
      )}
      {page < pages ? (
        <Link className="market-link" href={href(page + 1)}>
          {localize("Next")} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

function Notice({
  kind,
  failed,
  retry,
}: {
  kind: string;
  failed: boolean;
  retry: string;
}) {
  const localize = translator(useLocale());

  const Icon = failed ? RotateCw : PackageSearch;

  return (
    <div
      role="status"
      className="flex flex-col gap-4 rounded-card border border-dashed border-line bg-surface p-5 sm:flex-row sm:items-center sm:p-6"
    >
      <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
        <Icon aria-hidden="true" className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg font-bold">
          {failed ? "We couldn’t load " + kind : "No matching " + kind}
        </p>
        <p className="mt-1 text-sm text-muted">
          {failed
            ? localize("Check your connection or try again in a moment.")
            : localize("Try a shorter search or choose a different department.")}
        </p>
      </div>
      {failed ? (
        <a href={retry} className={buttonStyles({ variant: "secondary", size: "sm" })}>
          {localize("Try again")}
        </a>
      ) : (
        <Link
          href="/categories"
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {localize("Browse departments")}{" "}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export async function Discovery({
  mode,
  searchParams,
}: DiscoveryProps & { mode: "products" | "search" }) {
  const localize = translator(await getLocale());

  const params = await searchParams;
  const combined = mode === "search";
  const state: DiscoveryState = {
    ...normalizePublicProductQuery({ ...params, query: params.q }),
    currency:
      typeof params.currency === "string" &&
      currencies.includes(params.currency)
        ? params.currency
        : undefined,
    country:
      typeof params.country === "string" && countries.includes(params.country)
        ? params.country
        : undefined,
    inStock: params.stock === "1",
    shopPage: normalizePublicProductQuery({ page: params.shopPage }).page,
  };
  const shopLimit = combined ? 6 : 48;
  const [products, shops, auth] = await Promise.all([
    getPublicProducts(state),
    searchPublicShops({
      query: combined ? state.query : undefined,
      category: combined ? (state.category ?? undefined) : undefined,
      currency: state.currency,
      country: state.country,
      page: state.shopPage,
      limit: shopLimit,
    }),
    getAuthContext(),
  ]);
  const url = (delta: Partial<DiscoveryState> = {}) =>
    discoveryUrl(mode, state, delta);
  const reset = { page: 1, shopPage: 1 };
  const category = state.category && getCategoryBySlug(state.category);
  const selected = shops.data.find((s) => s.slug === state.shop);
  const chips: [string, Partial<DiscoveryState>][] = [];
  if (state.country)
    chips.push([
      localize.region(state.country, countryName(state.country))!,
      { country: undefined },
    ]);
  if (state.currency) chips.push([state.currency, { currency: undefined }]);
  if (state.query) chips.push([state.query, { query: "" }]);
  if (category) chips.push([category.name, { category: null }]);
  if (state.shop) chips.push([selected?.name ?? state.shop, { shop: null }]);
  if (state.inStock) chips.push(["In stock", { inStock: false }]);
  if (state.sort !== "newest")
    chips.push([publicProductSortLabel(state.sort), { sort: "newest" }]);
  const shopPages = (
    <Pages
      label={combined ? localize("Shop pages") : localize("Shop choices")}
      page={state.shopPage}
      pages={Math.ceil(shops.total / shopLimit)}
      href={(shopPage) =>
        url({ shopPage }) + (combined ? "#shops" : "#filters")
      }
    />
  );

  return (
    <>
      <div className="bg-brand-950 text-white">
        <div className="container-page py-4 sm:py-5">
          <p className="market-label text-gold-300">
            <T id={combined ? "Search" : "Product catalogue"} />
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            <T
              id={combined ? "Search products and shops" : "Explore products"}
            />
          </h1>
          <DiscoveryForm
            id="filters"
            key={url()}
            role="search"
            aria-label={localize("Discover")}
            method="get"
            action={`/${mode}`}
            className="mt-5 scroll-mt-32 rounded-panel bg-white p-3 text-ink sm:p-5"
          >
            <div className="flex items-center gap-2">
              <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line-strong bg-canvas px-3 focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-200">
                <Search size={18} aria-hidden="true" />
                <span className="sr-only">{localize("Search terms")}</span>
                <SearchInput
                  type="search"
                  name="q"
                  defaultValue={state.query}
                  maxLength={80}
                  hint={
                    combined
                      ? localize("Product, shop or city")
                      : localize("Find a product")
                  }
                  className="h-12 w-full min-w-0 bg-transparent text-base outline-none"
                />
              </label>
              <Button
                type="submit"
                size="lg"
                className="bg-clay px-4 hover:bg-clay-dark"
                aria-label={localize("Search")}
              >
                <span className="hidden sm:block">
                  <T id="Search" />
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </Button>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 min-[370px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-7 items-end">
              <label className="discovery-field">
                <T id="Shop location" />
                <select name="country" defaultValue={state.country ?? ""}>
                  <option value="">
                    <T id="All countries" />
                  </option>
                  {regions.map((r) => (
                    <option key={r.code} value={r.code}>
                      {localize.region(r.code, r.name)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="discovery-field">
                <T id="Currency" />
                <select name="currency" defaultValue={state.currency ?? ""}>
                  <option value="">
                    <T id="All currencies" />
                  </option>
                  {currencies.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="discovery-field">
                <T id="Department" />
                <select name="category" defaultValue={state.category ?? ""}>
                  <option value="">
                    <T id="All departments" />
                  </option>
                  {marketplaceCategories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              {!combined && (
                <label className="discovery-field">
                  <T id="Shop" />
                  <select name="shop" defaultValue={state.shop ?? ""}>
                    <option value="">
                      <T id="All shops" />
                    </option>
                    {state.shop && !selected && (
                      <option value={state.shop}>{state.shop}</option>
                    )}
                    {shops.data.map((shop) => (
                      <option key={shop.id} value={shop.slug}>
                        {shop.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {combined && state.shop && (
                <input type="hidden" name="shop" value={state.shop} />
              )}
              <label
                className={
                  combined
                    ? "discovery-field min-[370px]:col-span-2"
                    : "discovery-field"
                }
              >
                <T id="Sort products" />
                <select name="sort" defaultValue={state.sort}>
                  {PUBLIC_PRODUCT_SORTS.map((sort) => (
                    <option key={sort} value={sort}>
                      {localize(publicProductSortLabel(sort))}
                    </option>
                  ))}
                </select>
              </label>
              <input type="hidden" name="pageSize" value={state.pageSize} />
              <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                <input
                  className="size-5 accent-brand-700"
                  name="stock"
                  type="checkbox"
                  value="1"
                  defaultChecked={state.inStock}
                />
                <T id="In stock only" />
              </label>
              <Button type="submit">
                <T id="Apply filters" />
              </Button>
            </div>
            {!combined &&
              (shops.error ? (
                <p className="mt-2 text-sm text-muted">
                  {localize(
                    "Shop options unavailable. You can still search products.",
                  )}
                </p>
              ) : (
                shopPages
              ))}
            {state.sort.startsWith("price_") && !state.currency && (
              <p className="mt-3 text-sm text-muted">
                {localize(
                  "Prices are sorted within each currency. Choose a currency to compare prices directly.",
                )}
              </p>
            )}
          </DiscoveryForm>
        </div>
      </div>
      <div className="container-page pb-12">
        {chips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {chips.map(([label, remove]) => (
              <Link
                key={Object.keys(remove)[0]}
                href={url({ ...reset, ...remove })}
                aria-label={localize.format("Remove filter: {0}", [label])}
                className="inline-flex min-h-10 max-w-full items-center gap-2 rounded-full border border-line-strong bg-white px-3 text-sm hover:bg-brand-50"
              >
                <span className="truncate">{localize(label)}</span>
                <X size={14} aria-hidden="true" />
              </Link>
            ))}
            <Link href={`/${mode}`} className="market-link">
              <T id="Clear all" />
            </Link>
          </div>
        )}
        <section id="products" className="scroll-mt-32 pt-3">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3">
            <h2 className="font-display text-xl font-bold">
              <T id="Products" />
              {!products.error && (
                <span className="text-muted"> · {products.total}</span>
              )}
            </h2>
            {combined ? (
              <Link className="market-link" href="#shops">
                <Store size={16} aria-hidden="true" /> {localize("Shops")}
                {!shops.error && " · " + shops.total}
              </Link>
            ) : (
              <Link
                className="market-link"
                href={discoveryUrl("search", state, { ...reset, shop: null })}
              >
                {localize("Browse matching shops")}{" "}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
          </div>
          {products.data.length ? (
            <PublicProductGrid
              products={products.data}
              signedIn={Boolean(auth)}
            />
          ) : (
            <Notice kind="products" failed={!!products.error} retry={url()} />
          )}
          {combined && products.total > products.data.length && (
            <Link
              href={discoveryUrl("products", state, reset)}
              className="market-link mt-2"
            >
              {localize("View all matching products")}{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
          <Pages
            label={localize("Product pages")}
            page={state.page}
            pages={Math.ceil(products.total / state.pageSize)}
            href={(page) => url({ page }) + "#products"}
          />
        </section>
        {combined && (
          <section
            id="shops"
            className="mt-8 scroll-mt-32 border-t border-line pt-6"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4">
              <h2 className="market-title">
                <T id="Shop directory" />
                {!shops.error && (
                  <span className="text-muted"> · {shops.total}</span>
                )}
              </h2>
              <Link href="/seller/onboarding" className="market-link">
                {localize("Open your shop")}{" "}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            {shops.data.length ? (
              <div className={shopGridClass(shops.data.length)}>
                {shops.data.map((shop) => (
                  <RealShopCard key={shop.id} shop={shop} />
                ))}
              </div>
            ) : (
              <Notice
                kind="shops"
                failed={shops.error}
                retry={url() + "#shops"}
              />
            )}
            {shopPages}
          </section>
        )}
      </div>
    </>
  );
}
