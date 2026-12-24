import type { PublicProductQuery } from "./public-query";

export interface DiscoveryState extends PublicProductQuery {
  currency?: string;
  country?: string;
  inStock: boolean;
  shopPage: number;
}

export function discoveryUrl(
  mode: "products" | "search",
  state: DiscoveryState,
  change: Partial<DiscoveryState> = {},
) {
  const next = { ...state, ...change };
  const params = new URLSearchParams();
  if (next.currency) params.set("currency", next.currency);
  if (next.country) params.set("country", next.country);
  if (next.query) params.set("q", next.query);
  if (next.category) params.set("category", next.category);
  if (next.shop) params.set("shop", next.shop);
  if (next.sort !== "newest") params.set("sort", next.sort);
  if (next.inStock) params.set("stock", "1");
  if (next.pageSize !== 12) params.set("pageSize", String(next.pageSize));
  if (next.page > 1) params.set("page", String(next.page));
  if (next.shopPage > 1) params.set("shopPage", String(next.shopPage));
  return "/" + mode + (params.size ? "?" + params : "");
}
