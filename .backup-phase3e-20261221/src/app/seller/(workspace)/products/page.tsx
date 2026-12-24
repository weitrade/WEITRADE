import type { Metadata } from "next";
import { ArrowRight, Package, Plus, Store } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { PageHeader } from "@/components/shared/page-header";
import { ProductStatusBadge } from "@/components/shared/status-badge";
import { ProductRowActions } from "@/components/seller/product-row-actions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { getCategoryDefinition } from "@/config/marketplace";
import { requireRole } from "@/lib/auth/guards";
import {
  getSellerProductContext,
  getSellerProducts,
} from "@/lib/data/products";
import { formatDate, formatRwf } from "@/lib/utils";
import { PRODUCT_STATUSES, type ProductStatus } from "@/types/domain";

export const metadata: Metadata = {
  title: "Products",
};

interface SellerProductsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? "";
  return "";
}

function productStatusLabel(status: ProductStatus) {
  switch (status) {
    case "draft":
      return "Drafts";
    case "published":
      return "Published";
    case "archived":
      return "Archived";
    default:
      return "Suspended";
  }
}

function buildProductsHref(
  filters: { query: string; shopId: string; status: string },
  page = 1,
) {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.shopId) params.set("shop", filters.shopId);
  if (filters.status) params.set("status", filters.status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/seller/products?${query}` : "/seller/products";
}

export default async function SellerProductsPage({
  searchParams,
}: SellerProductsPageProps) {
  const auth = await requireRole(["seller"], "/seller/products");
  const query = await searchParams;

  const rawQuery = firstParam(query.q).trim().slice(0, 80);
  const rawStatus = firstParam(query.status);
  const statusFilter = PRODUCT_STATUSES.includes(rawStatus as ProductStatus)
    ? (rawStatus as ProductStatus)
    : null;
  const rawShop = firstParam(query.shop);
  const rawPage = Number.parseInt(firstParam(query.page), 10);
  const requestedPage = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const contextResult = await getSellerProductContext();

  if (contextResult.error || !contextResult.data) {
    return (
      <div className="space-y-7">
        <PageHeader
          eyebrow="Seller workspace"
          title="Products"
          description="Manage the product catalogue for shops you own or help manage."
        />
        <Alert variant="error" title="We could not load your products">
          {contextResult.error ?? "Please try again shortly."}
        </Alert>
      </div>
    );
  }

  const context = contextResult.data;
  const selectedShopId =
    rawShop && context.shops.some((shop) => shop.id === rawShop)
      ? rawShop
      : "";
  const canCreate = context.manageableShopIds.length > 0;
  const hasFilters = Boolean(rawQuery || statusFilter || selectedShopId);

  const listResult = await getSellerProducts(context, {
    query: rawQuery,
    status: statusFilter,
    shopId: selectedShopId || null,
    page: requestedPage,
    pageSize: 12,
  });

  const totalPages = Math.max(1, Math.ceil(listResult.total / listResult.pageSize));
  const currentPage = Math.min(listResult.page, totalPages);
  const filters = {
    query: rawQuery,
    shopId: selectedShopId,
    status: statusFilter ?? "",
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Seller workspace"
        title="Products"
        description="Real products from the shops you own or help manage. Create drafts, upload photos, set prices in RWF and stock, then publish or archive each product."
        actions={
          canCreate ? (
            <>
              <ButtonLink href="/seller/shops" variant="secondary">
                <Store aria-hidden="true" className="size-4" />
                My shops
              </ButtonLink>
              <ButtonLink href="/seller/products/new">
                <Plus aria-hidden="true" className="size-4" />
                Add product
              </ButtonLink>
            </>
          ) : (
            <ButtonLink href="/seller/shops" variant="secondary">
              <Store aria-hidden="true" className="size-4" />
              My shops
            </ButtonLink>
          )
        }
      />

      {!context.isApprovedSeller ? (
        <Alert variant="info" title="Product management needs an approved seller account">
          Your seller application is not approved right now, so you can only view
          products in shops you belong to.{" "}
          <Link
            href="/seller/onboarding"
            className="font-semibold underline underline-offset-4"
          >
            View your seller application
          </Link>
          .
        </Alert>
      ) : context.shops.length > 0 && !canCreate ? (
        <Alert variant="info" title="Read-only product access">
          You are a staff member of these shops. Staff can view products and their
          images, but only approved seller owners and managers can add, edit,
          publish, archive or remove images.
        </Alert>
      ) : null}

      {listResult.error ? (
        <Alert variant="error" title="We could not load products">
          {listResult.error}
        </Alert>
      ) : null}

      {context.shops.length === 0 ? (
        <EmptyState
          icon={Store}
          eyebrow="Product catalogue"
          title="Create a shop before adding products"
          description={
            auth.isSeller
              ? "Products belong to a shop. Create your first storefront, then add products to it from this page."
              : "Products belong to a shop. Once you have a shop you manage, products will appear here."
          }
          action={
            auth.isSeller ? (
              <ButtonLink href="/seller/shops/new">
                <Plus aria-hidden="true" className="size-4" />
                Create a shop
              </ButtonLink>
            ) : (
              <ButtonLink href="/seller/onboarding" variant="secondary">
                Seller application
              </ButtonLink>
            )
          }
        />
      ) : !listResult.error && listResult.total === 0 && !hasFilters ? (
        <EmptyState
          icon={Package}
          eyebrow="Product catalogue"
          title="No products yet"
          description={
            canCreate
              ? "Add your first product as a draft, upload photos, set a price in RWF and publish it when it is ready. Drafts stay private until you publish."
              : "No products have been added to the shops you belong to yet. Only approved seller owners and managers can add products."
          }
          action={
            canCreate ? (
              <ButtonLink href="/seller/products/new">
                <Plus aria-hidden="true" className="size-4" />
                Add product
              </ButtonLink>
            ) : (
              <ButtonLink href="/seller/shops" variant="secondary">
                View my shops
              </ButtonLink>
            )
          }
        />
      ) : (
        <>
          <Card className="p-4 sm:p-5">
            <form
              method="get"
              action="/seller/products"
              className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_12rem_auto] sm:items-end"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="products-search"
                  className="text-[0.8125rem] font-semibold text-ink-soft"
                >
                  Search
                </label>
                <Input
                  id="products-search"
                  name="q"
                  type="search"
                  defaultValue={rawQuery}
                  placeholder="Product name or SKU"
                  maxLength={80}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="products-shop-filter"
                  className="text-[0.8125rem] font-semibold text-ink-soft"
                >
                  Shop
                </label>
                <Select
                  id="products-shop-filter"
                  name="shop"
                  defaultValue={selectedShopId}
                >
                  <option value="">All shops</option>
                  {context.shops.map((shop) => (
                    <option key={shop.id} value={shop.id}>
                      {shop.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="products-status-filter"
                  className="text-[0.8125rem] font-semibold text-ink-soft"
                >
                  Status
                </label>
                <Select
                  id="products-status-filter"
                  name="status"
                  defaultValue={statusFilter ?? ""}
                >
                  <option value="">All statuses</option>
                  {PRODUCT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {productStatusLabel(status)}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" variant="secondary" size="md">
                  Apply filters
                </Button>
                {hasFilters ? (
                  <ButtonLink href="/seller/products" variant="ghost" size="md">
                    Clear
                  </ButtonLink>
                ) : null}
              </div>
            </form>
          </Card>

          {listResult.error ? null : listResult.total === 0 ? (
            <EmptyState
              icon={Package}
              eyebrow="Product catalogue"
              title="No products match these filters"
              description="Try a different search, shop or status filter to find the product you need."
              action={
                <ButtonLink href="/seller/products" variant="secondary">
                  Clear filters
                </ButtonLink>
              }
              compact
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                  Showing{" "}
                  <span className="font-semibold text-ink">
                    {(currentPage - 1) * listResult.pageSize + 1}–
                    {Math.min(
                      currentPage * listResult.pageSize,
                      listResult.total,
                    )}
                  </span>{" "}
                  of <span className="font-semibold text-ink">{listResult.total}</span>{" "}
                  {listResult.total === 1 ? "product" : "products"}
                </p>
                {hasFilters ? (
                  <Badge variant="outline">Filtered</Badge>
                ) : null}
              </div>

              <Card className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {listResult.data.map((product) => {
                    const category =
                      getCategoryDefinition(product.category)?.name ??
                      product.category;

                    return (
                      <li
                        key={product.id}
                        className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3.5">
                          <div className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-muted">
                            {product.imageUrl ? (
                              <Image
                                src={product.imageUrl}
                                alt=""
                                fill
                                unoptimized
                                sizes="64px"
                                className="object-cover"
                              />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center text-muted">
                                <Package aria-hidden="true" className="size-5" />
                              </span>
                            )}
                          </div>

                          <div className="min-w-0">
                            <Link
                              href={`/seller/products/${product.id}/edit`}
                              className="break-words text-sm font-semibold text-ink underline-offset-4 hover:text-brand-700 hover:underline"
                            >
                              {product.name}
                            </Link>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                              <span>{category}</span>
                              {product.sku ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>SKU {product.sku}</span>
                                </>
                              ) : null}
                              <span aria-hidden="true">·</span>
                              <span>{product.shopName}</span>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <ProductStatusBadge status={product.status} />
                              <Badge
                                variant={
                                  product.stockQuantity > 0 ? "outline" : "warning"
                                }
                              >
                                {product.stockQuantity > 0
                                  ? `${product.stockQuantity} in stock`
                                  : "Out of stock"}
                              </Badge>
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 sm:min-w-[7.5rem] sm:text-right">
                          <p className="font-display text-lg font-extrabold tracking-[-0.03em] text-ink">
                            {formatRwf(product.priceRwf)}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            Updated {formatDate(product.updatedAt)}
                          </p>
                        </div>

                        <div className="shrink-0">
                          <ProductRowActions
                            productId={product.id}
                            status={product.status}
                            canEdit={product.canEdit}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>

              {totalPages > 1 ? (
                <nav
                  aria-label="Product pages"
                  className="flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    {currentPage > 1 ? (
                      <ButtonLink
                        href={buildProductsHref(filters, currentPage - 1)}
                        variant="secondary"
                        size="sm"
                      >
                        <ArrowRight
                          aria-hidden="true"
                          className="size-3.5 rotate-180"
                        />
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
                        href={buildProductsHref(filters, currentPage + 1)}
                        variant="secondary"
                        size="sm"
                      >
                        Next
                        <ArrowRight aria-hidden="true" className="size-3.5" />
                      </ButtonLink>
                    ) : null}
                  </div>
                </nav>
              ) : null}
            </>
          )}
        </>
      )}
    </div>
  );
}
