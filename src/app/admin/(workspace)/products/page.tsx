import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { money } from "@/lib/markets";
import type { Metadata } from "next";
import { Filter, Package } from "lucide-react";

import {
  ModerationTabs,
  type ModerationTab,
} from "@/components/admin/moderation-tabs";
import { AdminHeader } from "@/components/admin/workspace";
import { ProductStatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getCategoryDefinition } from "@/config/marketplace";
import { MARKETPLACE_CATEGORY_DEFS } from "@/config/marketplace";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminProducts } from "@/lib/data/admin-products";
import { PRODUCT_STATUSES } from "@/types/domain";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Products"),
  };
}

const STATUS_TABS = [
  { label: "All", value: null },
  { label: "Published", value: "published" },
  { label: "Draft", value: "draft" },
  { label: "Archived", value: "archived" },
  { label: "Suspended", value: "suspended" },
] as const;

interface AdminProductsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminProductsPage({
  searchParams,
}: AdminProductsPageProps) {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/products");
  const params = await searchParams;
  const rawStatus = typeof params.status === "string" ? params.status : null;
  const search =
    typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const category = typeof params.category === "string" ? params.category : null;
  const page = Math.max(1, Number(params.page ?? 1) || 1);

  const statusFilter =
    rawStatus && (PRODUCT_STATUSES as readonly string[]).includes(rawStatus)
      ? rawStatus
      : null;

  const result = await getAdminProducts({
    status: statusFilter,
    category: category && category !== "all" ? category : null,
    query: search || null,
    page,
    pageSize: 20,
  });

  const tabs: ModerationTab[] = STATUS_TABS.map((tab) => {
    const query = new URLSearchParams();
    if (tab.value) query.set("status", tab.value);
    if (search) query.set("q", search);
    if (category && category !== "all") query.set("category", category);
    const qs = query.toString();
    return {
      label: tab.label,
      href: qs ? `/admin/products?${qs}` : "/admin/products",
      active: tab.value === statusFilter,
    };
  });

  function pageHref(nextPage: number) {
    const query = new URLSearchParams();
    if (statusFilter) query.set("status", statusFilter);
    if (search) query.set("q", search);
    if (category && category !== "all") query.set("category", category);
    if (nextPage > 1) query.set("page", String(nextPage));
    const qs = query.toString();
    return qs ? `/admin/products?${qs}` : "/admin/products";
  }

  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Marketplace review")}
        title={localize("Products")}
        description={localize(
          "Every product on Weitrade, including private drafts and suspended listings. Open a product to inspect its details, images and moderation history, then suspend or restore it with a written reason.",
        )}
        actions={
          <ButtonLink href="/admin/dashboard" variant="secondary">
            <Translation id="Back to overview" />
          </ButtonLink>
        }
      />

      <div className="space-y-5 rounded-panel border border-brand-100 bg-brand-50/60 p-4 sm:p-6">
        <form
          action="/admin/products"
          method="get"
          role="search"
          className="flex flex-col gap-2 sm:flex-row"
        >
          {statusFilter ? (
            <input type="hidden" name="status" value={statusFilter} />
          ) : null}
          <label htmlFor="admin-products-search" className="sr-only">
            {localize("Search products")}
          </label>
          <input
            id="admin-products-search"
            name="q"
            type="search"
            defaultValue={search}
            placeholder={localize("Search by product name, SKU or shop…")}
            className="h-11 min-w-0 flex-1 rounded-card border border-line bg-canvas px-4 text-sm text-ink placeholder:text-muted/75 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
          />
          <select
            name="category"
            defaultValue={category ?? "all"}
            className="h-11 min-w-0 rounded-card border border-line bg-canvas px-4 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
            aria-label={localize("Filter by category")}
          >
            <option value="all">{localize("All categories")}</option>
            {MARKETPLACE_CATEGORY_DEFS.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand-800 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
          >
            {localize("Search")}
          </button>
        </form>
        <div>
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-ink-soft">
            <Filter aria-hidden="true" className="size-3.5 text-accent-600" />
            {localize("Filter by status")}
          </div>
          <ModerationTabs
            tabs={tabs}
            label={localize("Filter products by status")}
          />
        </div>
      </div>

      {result.error ? (
        <Alert variant="error">{localize(result.error)}</Alert>
      ) : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={Package}
          eyebrow={
            statusFilter
              ? localize.format("Filter: {0}", [statusFilter])
              : localize("No product records")
          }
          title={
            statusFilter
              ? localize.format("No products with status “{0}”", [statusFilter])
              : localize("No products have been created yet")
          }
          description={
            statusFilter
              ? localize(
                  "Try another status filter or clear the filter to see every product.",
                )
              : localize(
                  "Once sellers create products they will appear here for moderation.",
                )
          }
          action={
            statusFilter || search || (category && category !== "all") ? (
              <ButtonLink href="/admin/products" variant="secondary">
                <Translation id="Clear filters" />
              </ButtonLink>
            ) : undefined
          }
        />
      ) : null}

      {result.data.length > 0 ? (
        <>
          <p className="text-xs font-medium text-muted" aria-live="polite">
            {localize("Showing")} {result.data.length} {localize("of")}{" "}
            {result.total} {localize("products")}
            {statusFilter
              ? localize.format(" with status “{0}”", [statusFilter])
              : ""}
            {search ? localize.format(" matching “{0}”", [search]) : ""}.
          </p>

          <div>
            <ul className="grid items-stretch gap-4 xl:grid-cols-2">
              {result.data.map((product) => {
                const categoryDef = getCategoryDefinition(product.category);
                return (
                  <li
                    key={product.id}
                    className="grid min-w-0 content-start gap-3 rounded-panel border border-line bg-white p-5 shadow-soft transition hover:border-brand-300 sm:grid-cols-2"
                  >
                    <div className="size-20 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-muted">
                      {product.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="size-full object-cover"
                        />
                      ) : (
                        <div className="flex size-full items-center justify-center text-muted">
                          <Package className="size-5" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="font-display text-lg font-bold text-brand-950">
                        {product.name}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {categoryDef?.name ?? product.category}{" "}
                        {localize("· Created")}{" "}
                        {localize.date(product.createdAt)}
                      </p>
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm text-ink-soft">
                        {product.shopName}
                      </p>
                      <p className="text-xs text-muted">
                        {localize("/shop/")}
                        {product.shopSlug}
                      </p>
                    </div>

                    <div className="text-sm font-semibold text-ink">
                      {money(product.priceRwf, product.currency)}
                    </div>

                    <div className="text-sm text-ink-soft">
                      {localize("Stock ·")} {product.stockQuantity}
                    </div>

                    <div>
                      <ProductStatusBadge status={product.status} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <ButtonLink
                        href={`/admin/products/${product.id}`}
                        size="sm"
                      >
                        {localize("Review")}
                      </ButtonLink>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {totalPages > 1 ? (
            <nav
              aria-label={localize("Pagination")}
              className="flex flex-wrap items-center justify-between gap-3"
            >
              {page > 1 ? (
                <ButtonLink
                  href={pageHref(page - 1)}
                  variant="secondary"
                  size="sm"
                >
                  {localize("Previous")}
                </ButtonLink>
              ) : (
                <span />
              )}
              <p className="text-xs text-muted">
                {localize("Page")} {page} {localize("of")} {totalPages}
              </p>
              {page < totalPages ? (
                <ButtonLink
                  href={pageHref(page + 1)}
                  variant="secondary"
                  size="sm"
                >
                  {localize("Next")}
                </ButtonLink>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
