import type { Metadata } from "next";
import { ArrowRight, Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";

import { getCategoryBySlug, marketplaceCategories } from "@/config/categories";
import { PublicProductGrid } from "@/components/storefront/public-product-card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { getPublicProducts } from "@/lib/data/public-products";
import { searchPublicShops } from "@/lib/data/shops";
import { normalizePublicProductQuery, publicProductSortLabel } from "@/lib/products/public-query";


export const metadata: Metadata = {
  title: "Products",
  description: "Browse published products from approved Weitrade shops in Rwanda.",
};

interface ProductsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? "";
  return "";
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const params = await searchParams;
  const normalized = normalizePublicProductQuery({
    query: firstParam(params.q),
    category: firstParam(params.category),
    shop: firstParam(params.shop),
    sort: firstParam(params.sort),
    page: firstParam(params.page),
    pageSize: firstParam(params.pageSize),
  });

  const result = await getPublicProducts({
    query: normalized.query,
    category: normalized.category,
    shop: normalized.shop,
    sort: normalized.sort,
    page: normalized.page,
    pageSize: normalized.pageSize,
  });

  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const currentPage = Math.min(result.page, totalPages);
  const hasFilters = Boolean(
    normalized.query || normalized.category || normalized.shop || normalized.sort !== "newest",
  );

  const shopsForFilter = await searchPublicShops({ limit: 100 });

  return (
    <>
      <section className="hero-wash border-b border-line">
        <div className="container-page py-12 sm:py-16">
          <p className="flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-700">
            <span aria-hidden="true" className="h-px w-5 bg-accent-400" />
            Product catalogue
          </p>
          <h1 className="mt-3 max-w-2xl font-display text-[2.25rem] font-extrabold leading-[1.06] tracking-[-0.04em] text-ink sm:text-5xl">
            Real products from{" "}
            <span className="font-editorial font-medium italic text-brand-700">
              approved shops.
            </span>
          </h1>
          <p className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-muted sm:text-base">
            Browse published products with genuine photos, prices in RWF and
            availability. Only items from approved and active Weitrade shops are
            shown.
          </p>

          <form
            action="/products"
            method="get"
            role="search"
            className="mt-7 flex max-w-3xl flex-col gap-2 rounded-2xl border border-line bg-surface p-2 shadow-soft sm:flex-row sm:items-center sm:rounded-full sm:pl-5"
          >
            <div className="flex flex-1 items-center gap-2.5 px-3">
              <Search aria-hidden="true" className="size-4.5 shrink-0 text-muted" />
              <label htmlFor="product-query" className="sr-only">
                Search products
              </label>
              <Input
                id="product-query"
                name="q"
                type="search"
                defaultValue={normalized.query}
                placeholder="What are you looking for?"
                className="h-11 border-0 bg-transparent px-0 shadow-none focus:ring-0"
              />
            </div>

            <div className="relative sm:w-44">
              <label htmlFor="product-category" className="sr-only">
                Category
              </label>
              <Select
                id="product-category"
                name="category"
                defaultValue={normalized.category ?? ""}
                className="h-11 rounded-xl sm:rounded-full"
              >
                <option value="">All categories</option>
                {marketplaceCategories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </div>

            <Button type="submit" className="h-11 px-6">
              Search
            </Button>
          </form>
        </div>
      </section>

      <section className="container-page py-10 sm:py-12">
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {normalized.query ? (
            <Badge variant="brand">“{normalized.query}”</Badge>
          ) : null}
          {normalized.category ? (
            <Badge variant="accent">
              {getCategoryBySlug(normalized.category)?.name ?? normalized.category}
            </Badge>
          ) : null}
          {normalized.shop ? (
            <Badge variant="outline">{normalized.shop}</Badge>
          ) : null}
          {normalized.sort !== "newest" ? (
            <Badge variant="outline">{publicProductSortLabel(normalized.sort)}</Badge>
          ) : null}
          {hasFilters ? (
            <Link
              href="/products"
              className="ml-1 rounded text-xs font-semibold text-brand-700 underline-offset-4 hover:underline"
            >
              Clear filters
            </Link>
          ) : null}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="space-y-6">
            {result.error ? (
              <Alert variant="error" title="We could not load products">
                {result.error}
              </Alert>
            ) : result.total === 0 ? (
              <EmptyState
                icon={Search}
                eyebrow={hasFilters ? "Product search" : "Product catalogue"}
                title={
                  hasFilters
                    ? "No matching products found."
                    : "No products have been listed yet."
                }
                description={
                  hasFilters
                    ? "No published products match your filters yet. Try a different search, category or shop."
                    : "Approved shops will add real products here. We do not show placeholder stock."
                }
                action={
                  <ButtonLink href="/categories" variant="secondary">
                    <SlidersHorizontal aria-hidden="true" className="size-4" />
                    Browse categories
                  </ButtonLink>
                }
                secondaryAction={
                  <ButtonLink href="/seller/onboarding" variant="ghost">
                    Open your shop
                  </ButtonLink>
                }
              />
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-muted">
                    Showing{" "}
                    <span className="font-semibold text-ink">
                      {(currentPage - 1) * result.pageSize + 1}–
                      {Math.min(currentPage * result.pageSize, result.total)}
                    </span>{" "}
                    of{" "}
                    <span className="font-semibold text-ink">{result.total}</span>{" "}
                    {result.total === 1 ? "product" : "products"}
                  </p>
                  {hasFilters ? <Badge variant="outline">Filtered</Badge> : null}
                </div>

                <PublicProductGrid products={result.data} />

                {totalPages > 1 ? (
                  <nav
                    aria-label="Product pages"
                    className="flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      {currentPage > 1 ? (
                        <ButtonLink
                          href={`/products?${new URLSearchParams({
                            ...(normalized.query ? { q: normalized.query } : {}),
                            ...(normalized.category
                              ? { category: normalized.category }
                              : {}),
                            ...(normalized.shop ? { shop: normalized.shop } : {}),
                            ...(normalized.sort !== "newest"
                              ? { sort: normalized.sort }
                              : {}),
                            page: String(currentPage - 1),
                          }).toString()}`}
                          variant="secondary"
                          size="sm"
                        >
                          Previous
                        </ButtonLink>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted">
                      Page {currentPage} of {totalPages}
                    </p>
                    <div>
                      {currentPage < totalPages ? (
                        <ButtonLink
                          href={`/products?${new URLSearchParams({
                            ...(normalized.query ? { q: normalized.query } : {}),
                            ...(normalized.category
                              ? { category: normalized.category }
                              : {}),
                            ...(normalized.shop ? { shop: normalized.shop } : {}),
                            ...(normalized.sort !== "newest"
                              ? { sort: normalized.sort }
                              : {}),
                            page: String(currentPage + 1),
                          }).toString()}`}
                          variant="secondary"
                          size="sm"
                        >
                          Next
                        </ButtonLink>
                      ) : null}
                    </div>
                  </nav>
                ) : null}
              </>
            )}
          </div>

          <div className="space-y-5">
            <Card>
              <CardBody>
                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                  Refine results
                </h2>
                <form method="get" action="/products" className="mt-4 space-y-3">
                  <input type="hidden" name="q" value={normalized.query} />
                  <div className="space-y-1.5">
                    <label
                      htmlFor="refine-shop"
                      className="text-[0.8125rem] font-semibold text-ink-soft"
                    >
                      Shop
                    </label>
                    <Select
                      id="refine-shop"
                      name="shop"
                      defaultValue={normalized.shop ?? ""}
                    >
                      <option value="">All shops</option>
                      {shopsForFilter.map((shop) => (
                        <option key={shop.id} value={shop.slug}>
                          {shop.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="refine-sort"
                      className="text-[0.8125rem] font-semibold text-ink-soft"
                    >
                      Sort by
                    </label>
                    <Select
                      id="refine-sort"
                      name="sort"
                      defaultValue={normalized.sort}
                    >
                      <option value="newest">Newest first</option>
                      <option value="price_asc">Price: low to high</option>
                      <option value="price_desc">Price: high to low</option>
                      <option value="name">Name A–Z</option>
                    </Select>
                  </div>
                  <Button type="submit" variant="secondary" className="w-full">
                    Apply
                  </Button>
                </form>
              </CardBody>
            </Card>

            <Card>
              <CardBody>
                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                  Browse a category
                </h2>
                <ul className="mt-3 divide-y divide-line">
                  {marketplaceCategories.map((category) => (
                    <li key={category.slug}>
                      <Link
                        href={`/products?category=${category.slug}`}
                        className="flex items-center justify-between gap-3 rounded-lg py-2.5 text-sm font-medium text-ink-soft transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                      >
                        {category.name}
                        <ArrowRight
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
