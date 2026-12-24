import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { money } from "@/lib/markets";
import type { Metadata } from "next";
import { ArrowRight, Package, Plus, Store } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { SellerHeader } from "@/components/seller/workspace";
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
import { PRODUCT_STATUSES, type ProductStatus } from "@/types/domain";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Products"),
  };
}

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
  const localize = translator(await getLocale());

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
        <SellerHeader
          eyebrow={localize("Seller workspace")}
          title={localize("Products")}
          description={localize(
            "Manage the product catalogue for shops you own or help manage.",
          )}
        />
        <Alert
          variant="error"
          title={localize("We could not load your products")}
        >
          {contextResult.error ?? localize("Please try again shortly.")}
        </Alert>
      </div>
    );
  }

  const context = contextResult.data;
  const selectedShopId =
    rawShop && context.shops.some((shop) => shop.id === rawShop) ? rawShop : "";
  const canCreate = context.manageableShopIds.length > 0;
  const hasFilters = Boolean(rawQuery || statusFilter || selectedShopId);

  const listResult = await getSellerProducts(context, {
    query: rawQuery,
    status: statusFilter,
    shopId: selectedShopId || null,
    page: requestedPage,
    pageSize: 12,
  });

  const totalPages = Math.max(
    1,
    Math.ceil(listResult.total / listResult.pageSize),
  );
  const currentPage = Math.min(listResult.page, totalPages);
  const filters = {
    query: rawQuery,
    shopId: selectedShopId,
    status: statusFilter ?? "",
  };

  return (
    <div className="space-y-8">
      <SellerHeader
        eyebrow={localize("Seller workspace")}
        title={localize("Products")}
        description={localize(
          "Manage prices, stock and publication across your shops.",
        )}
        actions={
          canCreate ? (
            <>
              <ButtonLink href="/seller/shops" variant="secondary">
                <Store aria-hidden="true" className="size-4" />
                <Translation id="My shops" />
              </ButtonLink>
              <ButtonLink href="/seller/products/new">
                <Plus aria-hidden="true" className="size-4" />
                <Translation id="Add product" />
              </ButtonLink>
            </>
          ) : (
            <ButtonLink href="/seller/shops" variant="secondary">
              <Store aria-hidden="true" className="size-4" />
              <Translation id="My shops" />
            </ButtonLink>
          )
        }
      />

      {!context.isApprovedSeller ? (
        <Alert
          variant="info"
          title={localize(
            "Product management needs an approved seller account",
          )}
        >
          {localize(
            "Your seller application is not approved right now, so you can only view products in shops you belong to.",
          )}{" "}
          <Link
            href="/seller/onboarding"
            className="font-semibold underline underline-offset-4"
          >
            {localize("View your seller application")}
          </Link>
          .
        </Alert>
      ) : context.shops.length > 0 && !canCreate ? (
        <Alert variant="info" title={localize("Read-only product access")}>
          {localize(
            "You are a staff member of these shops. Staff can view products and their images, but only approved seller owners and managers can add, edit, publish, archive or remove images.",
          )}
        </Alert>
      ) : null}

      {listResult.error ? (
        <Alert variant="error" title={localize("We could not load products")}>
          {localize(listResult.error)}
        </Alert>
      ) : null}

      {context.shops.length === 0 ? (
        <EmptyState
          icon={Store}
          eyebrow={localize("Product catalogue")}
          title={localize("Create a shop before adding products")}
          description={
            auth.isSeller
              ? localize(
                  "Products belong to a shop. Create your first storefront, then add products to it from this page.",
                )
              : localize(
                  "Products belong to a shop. Once you have a shop you manage, products will appear here.",
                )
          }
          action={
            auth.isSeller ? (
              <ButtonLink href="/seller/shops/new">
                <Plus aria-hidden="true" className="size-4" />
                <Translation id="Create a shop" />
              </ButtonLink>
            ) : (
              <ButtonLink href="/seller/onboarding" variant="secondary">
                <Translation id="Seller application" />
              </ButtonLink>
            )
          }
        />
      ) : !listResult.error && listResult.total === 0 && !hasFilters ? (
        <EmptyState
          icon={Package}
          eyebrow={localize("Product catalogue")}
          title={localize("No products yet")}
          description={
            canCreate
              ? localize(
                  "Add your first product as a draft, upload photos, set a price and publish it when it is ready. Drafts stay private until you publish.",
                )
              : localize(
                  "No products have been added to the shops you belong to yet. Only approved seller owners and managers can add products.",
                )
          }
          action={
            canCreate ? (
              <ButtonLink href="/seller/products/new">
                <Plus aria-hidden="true" className="size-4" />
                <Translation id="Add product" />
              </ButtonLink>
            ) : (
              <ButtonLink href="/seller/shops" variant="secondary">
                <Translation id="View my shops" />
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
              className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-[minmax(0,1fr)_12rem_12rem_auto] sm:items-end"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="products-search"
                  className="text-[0.8125rem] font-semibold text-ink-soft"
                >
                  {localize("Search")}
                </label>
                <Input
                  id="products-search"
                  name="q"
                  type="search"
                  defaultValue={rawQuery}
                  placeholder={localize("Product name or SKU")}
                  maxLength={80}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="products-shop-filter"
                  className="text-[0.8125rem] font-semibold text-ink-soft"
                >
                  {localize("Shop")}
                </label>
                <Select
                  id="products-shop-filter"
                  name="shop"
                  defaultValue={selectedShopId}
                >
                  <option value="">{localize("All shops")}</option>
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
                  {localize("Status")}
                </label>
                <Select
                  id="products-status-filter"
                  name="status"
                  defaultValue={statusFilter ?? ""}
                >
                  <option value="">{localize("All statuses")}</option>
                  {PRODUCT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {productStatusLabel(status)}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" variant="secondary" size="md">
                  {localize("Apply filters")}
                </Button>
                {hasFilters ? (
                  <ButtonLink href="/seller/products" variant="ghost" size="md">
                    {localize("Clear")}
                  </ButtonLink>
                ) : null}
              </div>
            </form>
          </Card>

          {listResult.error ? null : listResult.total === 0 ? (
            <EmptyState
              icon={Package}
              eyebrow={localize("Product catalogue")}
              title={localize("No products match these filters")}
              description={localize(
                "Try a different search, shop or status filter to find the product you need.",
              )}
              action={
                <ButtonLink href="/seller/products" variant="secondary">
                  <Translation id="Clear filters" />
                </ButtonLink>
              }
              compact
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                  {localize("Showing")}{" "}
                  <span className="font-semibold text-ink">
                    {(currentPage - 1) * listResult.pageSize + 1}–
                    {Math.min(
                      currentPage * listResult.pageSize,
                      listResult.total,
                    )}
                  </span>{" "}
                  {localize("of")}{" "}
                  <span className="font-semibold text-ink">
                    {listResult.total}
                  </span>{" "}
                  {listResult.total === 1
                    ? localize("product")
                    : localize("products")}
                </p>
                {hasFilters ? (
                  <Badge variant="outline">{localize("Filtered")}</Badge>
                ) : null}
              </div>

              <div>
                <ul className="grid gap-4 xl:grid-cols-2">
                  {listResult.data.map((product) => {
                    const category =
                      getCategoryDefinition(product.category)?.name ??
                      product.category;

                    return (
                      <li
                        key={product.id}
                        className="grid min-w-0 grid-cols-[1fr_auto] items-center gap-4 rounded-panel border border-line bg-white p-5 shadow-soft hover:border-brand-300"
                      >
                        <div className="col-span-2 flex min-w-0 items-center gap-4 border-b border-line pb-4">
                          <div className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-muted">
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
                                <Package
                                  aria-hidden="true"
                                  className="size-5"
                                />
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
                                  <span>
                                    {localize("SKU")} {product.sku}
                                  </span>
                                </>
                              ) : null}
                              <span aria-hidden="true">·</span>
                              <span>{product.shopName}</span>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <ProductStatusBadge status={product.status} />
                              <Badge
                                variant={
                                  product.stockQuantity > 0
                                    ? "outline"
                                    : "warning"
                                }
                              >
                                {product.stockQuantity > 0
                                  ? localize.format("{0} in stock", [
                                      product.stockQuantity,
                                    ])
                                  : localize("Out of stock")}
                              </Badge>
                            </div>
                          </div>
                        </div>

                        <div className="min-w-0">
                          <p className="font-display text-lg font-extrabold tracking-[-0.03em] text-ink">
                            {money(product.priceRwf, product.currency)}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            {localize("Updated")}{" "}
                            {localize.date(product.updatedAt)}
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
              </div>

              {totalPages > 1 ? (
                <nav
                  aria-label={localize("Product pages")}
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
                        {localize("Previous")}
                      </ButtonLink>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted">
                    {localize("Page")} {currentPage} {localize("of")}{" "}
                    {totalPages}
                  </p>
                  <div>
                    {currentPage < totalPages ? (
                      <ButtonLink
                        href={buildProductsHref(filters, currentPage + 1)}
                        variant="secondary"
                        size="sm"
                      >
                        {localize("Next")}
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
