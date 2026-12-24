import type { Metadata } from "next";
import { Filter, Package } from "lucide-react";

import { ModerationTabs, type ModerationTab } from "@/components/admin/moderation-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { ProductStatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getCategoryDefinition } from "@/config/marketplace";
import { MARKETPLACE_CATEGORY_DEFS } from "@/config/marketplace";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminProducts } from "@/lib/data/admin-products";
import { formatDate, formatRwf } from "@/lib/utils";
import { PRODUCT_STATUSES } from "@/types/domain";

export const metadata: Metadata = {
  title: "Products",
};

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

export default async function AdminProductsPage({ searchParams }: AdminProductsPageProps) {
  await requireAdminMfa("/admin/products");
  const params = await searchParams;
  const rawStatus = typeof params.status === "string" ? params.status : null;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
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
    <div className="space-y-8">
      <PageHeader
        eyebrow="Admin workspace"
        title="Products"
        description="Every product on Weitrade, including private drafts and suspended listings. Open a product to inspect its details, images and moderation history, then suspend or restore it with a written reason."
        actions={
          <ButtonLink href="/admin/dashboard" variant="secondary">
            Back to overview
          </ButtonLink>
        }
      />

      <div className="space-y-4 rounded-card border border-line bg-surface p-4 shadow-soft sm:p-5">
        <form action="/admin/products" method="get" role="search" className="flex flex-col gap-2 sm:flex-row">
          {statusFilter ? <input type="hidden" name="status" value={statusFilter} /> : null}
          <label htmlFor="admin-products-search" className="sr-only">
            Search products
          </label>
          <input
            id="admin-products-search"
            name="q"
            type="search"
            defaultValue={search}
            placeholder="Search by product name, SKU or shop…"
            className="h-10 flex-1 rounded-full border border-line bg-canvas px-4 text-sm text-ink placeholder:text-muted/75 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
          />
          <select
            name="category"
            defaultValue={category ?? "all"}
            className="h-10 rounded-full border border-line bg-canvas px-4 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>
            {MARKETPLACE_CATEGORY_DEFS.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center rounded-full bg-brand-800 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
          >
            Search
          </button>
        </form>
        <div>
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-ink-soft">
            <Filter aria-hidden="true" className="size-3.5 text-accent-600" />
            Filter by status
          </div>
          <ModerationTabs tabs={tabs} label="Filter products by status" />
        </div>
      </div>

      {result.error ? <Alert variant="error">{result.error}</Alert> : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={Package}
          eyebrow={statusFilter ? `Filter: ${statusFilter}` : "No product records"}
          title={statusFilter ? `No products with status “${statusFilter}”` : "No products have been created yet"}
          description={
            statusFilter
              ? "Try another status filter or clear the filter to see every product."
              : "Once sellers create products they will appear here for moderation."
          }
          action={
            statusFilter || search || (category && category !== "all") ? (
              <ButtonLink href="/admin/products" variant="secondary">
                Clear filters
              </ButtonLink>
            ) : undefined
          }
        />
      ) : null}

      {result.data.length > 0 ? (
        <>
          <p className="text-xs font-medium text-muted" aria-live="polite">
            Showing {result.data.length} of {result.total} products
            {statusFilter ? ` with status “${statusFilter}”` : ""}
            {search ? ` matching “${search}”` : ""}
            .
          </p>

          <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft">
            <div className="hidden grid-cols-[auto_minmax(0,1.6fr)_minmax(0,1.1fr)_auto_auto_auto_auto] items-center gap-4 border-b border-line bg-surface-muted/60 px-5 py-3 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-muted lg:grid">
              <span>Image</span>
              <span>Product</span>
              <span>Shop</span>
              <span>Price</span>
              <span>Stock</span>
              <span>Status</span>
              <span className="text-right">Review</span>
            </div>

            <ul className="divide-y divide-line">
              {result.data.map((product) => {
                const categoryDef = getCategoryDefinition(product.category);
                return (
                  <li
                    key={product.id}
                    className="grid gap-4 p-5 lg:grid-cols-[auto_minmax(0,1.6fr)_minmax(0,1.1fr)_auto_auto_auto_auto] lg:items-center lg:gap-4"
                  >
                    <div className="size-14 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-muted">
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
                      <p className="truncate font-semibold text-ink">{product.name}</p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {categoryDef?.name ?? product.category} · Created {formatDate(product.createdAt)}
                      </p>
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm text-ink-soft">{product.shopName}</p>
                      <p className="truncate text-xs text-muted">/shop/{product.shopSlug}</p>
                    </div>

                    <div className="text-sm font-semibold text-ink">
                      {formatRwf(product.priceRwf)}
                    </div>

                    <div className="text-sm text-ink-soft">{product.stockQuantity}</div>

                    <div>
                      <ProductStatusBadge status={product.status} />
                    </div>

                    <div className="flex items-center gap-2 lg:justify-end">
                      <ButtonLink href={`/admin/products/${product.id}`} size="sm">
                        Review
                      </ButtonLink>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {totalPages > 1 ? (
            <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
              {page > 1 ? (
                <ButtonLink href={pageHref(page - 1)} variant="secondary" size="sm">
                  Previous
                </ButtonLink>
              ) : (
                <span />
              )}
              <p className="text-xs text-muted">
                Page {page} of {totalPages}
              </p>
              {page < totalPages ? (
                <ButtonLink href={pageHref(page + 1)} variant="secondary" size="sm">
                  Next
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
