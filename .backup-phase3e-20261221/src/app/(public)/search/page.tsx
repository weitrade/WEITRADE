import {
  ChevronDown,
  ChevronRight,
  Compass,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import {
  getCategoryBySlug,
  marketplaceCategories,
} from "@/config/categories";
import { RealShopCard } from "@/components/home/featured-shops";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { searchPublicShops } from "@/lib/data/shops";
import { getPublicProducts } from "@/lib/data/public-products";
import { PublicProductGrid } from "@/components/storefront/public-product-card";

export const metadata: Metadata = {
  title: "Search",
  description: "Search products and shops across approved Weitrade storefronts.",
};

interface SearchPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const query =
    typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const categorySlug =
    typeof params.category === "string" ? params.category : "";
  const selectedCategory = getCategoryBySlug(categorySlug);
  const hasSearch = query.length > 0 || Boolean(selectedCategory);
  const [shops, productResult] = await Promise.all([
    searchPublicShops({
      query: query || undefined,
      category: selectedCategory?.slug,
    }),
    getPublicProducts({
      query: query || undefined,
      category: selectedCategory?.slug,
      pageSize: 12,
    }),
  ]);
  const products = productResult.data;

  return (
    <>
      <section className="hero-wash border-b border-line">
        <div className="container-page py-12 sm:py-16">
          <p className="flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-700">
            <span aria-hidden="true" className="h-px w-5 bg-accent-400" />
            Marketplace search
          </p>
          <h1 className="mt-3 max-w-2xl font-display text-[2.25rem] font-extrabold leading-[1.06] tracking-[-0.04em] text-ink sm:text-5xl">
            Find it across{" "}
            <span className="font-editorial font-medium italic text-brand-700">
              every shop.
            </span>
          </h1>
          <p className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-muted sm:text-base">
            Search published products and approved shops across Weitrade. Results
            come from real storefronts only.
          </p>

          <form
            action="/search"
            method="get"
            role="search"
            className="mt-7 flex max-w-3xl flex-col gap-2 rounded-2xl border border-line bg-surface p-2 shadow-soft sm:flex-row sm:items-center sm:rounded-full sm:pl-5"
          >
            <div className="flex flex-1 items-center gap-2.5 px-3">
              <Search aria-hidden="true" className="size-4.5 shrink-0 text-muted" />
              <label htmlFor="search-query" className="sr-only">
                Search products and shops
              </label>
              <Input
                id="search-query"
                name="q"
                type="search"
                defaultValue={query}
                placeholder="What are you looking for?"
                className="h-11 border-0 bg-transparent px-0 shadow-none focus:ring-0"
              />
            </div>

            <div className="relative sm:w-52">
              <label htmlFor="search-category" className="sr-only">
                Category
              </label>
              <Select
                id="search-category"
                name="category"
                defaultValue={selectedCategory?.slug ?? ""}
                className="h-11 rounded-xl sm:rounded-full"
              >
                <option value="">All categories</option>
                {marketplaceCategories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </Select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
              />
            </div>

            <Button type="submit" className="h-11 px-6">
              Search
            </Button>
          </form>
        </div>
      </section>

      <section className="container-page py-12 sm:py-16">
        {hasSearch ? (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted">Your search:</span>
            {query ? <Badge variant="brand">“{query}”</Badge> : null}
            {selectedCategory ? (
              <Badge variant="accent">{selectedCategory.name}</Badge>
            ) : null}
            <Link
              href="/search"
              className="ml-1 rounded text-xs font-semibold text-brand-700 underline-offset-4 hover:underline"
            >
              Clear search
            </Link>
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="space-y-6">
            {products.length > 0 ? (
              <div>
                <h2 className="mb-4 font-display text-xl font-extrabold tracking-[-0.03em] text-ink">
                  Products
                </h2>
                <PublicProductGrid products={products} />
              </div>
            ) : null}

            {shops.length > 0 ? (
              <div>
                <h2 className="mb-4 font-display text-xl font-extrabold tracking-[-0.03em] text-ink">
                  Shops
                </h2>
                <div className="grid gap-5 sm:grid-cols-2">
                  {shops.map((shop) => (
                    <RealShopCard key={shop.id} shop={shop} />
                  ))}
                </div>
              </div>
            ) : null}

            {products.length === 0 && shops.length === 0 ? (
              <EmptyState
                icon={Search}
                eyebrow={hasSearch ? "Search" : "Browse"}
                title={
                  hasSearch
                    ? "No matching products or shops found yet."
                    : "No products or shops are available yet."
                }
                description={
                  hasSearch
                    ? "No published products or approved shops match your filter yet."
                    : "Approved storefronts and published products appear here as sellers join Weitrade."
                }
                action={
                  <ButtonLink href="/categories" variant="secondary">
                    <Compass aria-hidden="true" className="size-4" />
                    Browse categories
                  </ButtonLink>
                }
                secondaryAction={
                  <ButtonLink href="/seller/onboarding" variant="ghost">
                    Open your shop
                  </ButtonLink>
                }
              />
            ) : null}
          </div>

          <div className="space-y-5">
            <Card>
              <CardBody>
                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                  What search will do
                </h2>
                <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink-soft">
                  {[
                    "Search product names and categories across shops",
                    "Filter by category, price and location",
                    "Sort by relevance, price or nearby shops",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent-500"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
                <Alert variant="info" className="mt-5" title="Live search">
                  Results come from published products and approved shops only. Cart,
                  checkout and orders arrive in later phases.
                </Alert>
              </CardBody>
            </Card>

            <Card>
              <CardBody>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                    Browse a category
                  </h2>
                  <SlidersHorizontal
                    aria-hidden="true"
                    className="size-4 text-muted"
                  />
                </div>
                <ul className="mt-3 divide-y divide-line">
                  {marketplaceCategories.map((category) => (
                    <li key={category.slug}>
                      <Link
                        href={`/search?category=${category.slug}`}
                        className="flex items-center justify-between gap-3 rounded-lg py-2.5 text-sm font-medium text-ink-soft transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                      >
                        {category.name}
                        <ChevronRight
                          aria-hidden="true"
                          className="size-4 shrink-0 text-muted"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          </div>
        </div>
      </section>
    </>
  );
}
