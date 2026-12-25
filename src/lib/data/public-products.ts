import "server-only";

import { unstable_rethrow } from "next/navigation";

import { getSignedProductImages } from "@/lib/products/signed-urls";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getPublicShopBySlug } from "@/lib/data/shops";
import { normalizePublicProductQuery } from "@/lib/products/public-query";
import type { PublicShop } from "@/types/domain";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface PublicProductCard {
  id: string;
  name: string;
  category: string;
  currency: string;
  priceRwf: number;
  stockQuantity: number;
  imageUrl: string | null;
  shopId: string;
  shopName: string;
  shopSlug: string;
  shopCountry: string;
  shopCity: string | null;
  shopDistrict: string | null;
  publishedAt: string | null;
  updatedAt: string;
}

export interface PublicProductImage {
  id: string;
  altText: string | null;
  signedUrl: string | null;
}

export interface PublicProductDetail {
  id: string;
  name: string;
  description: string | null;
  category: string;
  currency: string;
  priceRwf: number;
  stockQuantity: number;
  available: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  images: PublicProductImage[];
  shop: PublicShop;
}

interface ProductListRow {
  id: string;
  shop_id: string;
  name: string;
  category: string;
  currency: string;
  price_rwf: number;
  stock_quantity: number;
  updated_at: string;
  published_at: string | null;
  created_at: string;
  shops: {
    id: string;
    name: string;
    slug: string;
    country: string;
    city: string | null;
    district: string | null;
    status: string;
  };
}

interface ProductDetailRow {
  id: string;
  shop_id: string;
  name: string;
  description: string | null;
  category: string;
  currency: string;
  price_rwf: number;
  stock_quantity: number;
  status: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  shops: {
    id: string;
    owner_id: string;
    name: string;
    slug: string;
    description: string | null;
    category: string | null;
    brand_color: string;
    font_family: string;
    domestic_fee: number | null;
    international_fee: number | null;
    international_enabled: boolean;
    opening_hours: string | null;
    logo_url: string | null;
    cover_image_url: string | null;
    status: string;
    address_line: string | null;
    city: string | null;
    district: string | null;
    country: string;
    latitude: number | null;
    longitude: number | null;
    contact_email: string | null;
    contact_phone: string | null;
    contact_whatsapp: string | null;
    website_url: string | null;
    updated_at: string;
  };
}

const PUBLIC_SHOP_STATUSES = ["approved", "active"] as const;

const PRODUCT_LIST_SELECT =
  "id, shop_id, name, category, currency, price_rwf, stock_quantity, updated_at, published_at, created_at, shops!inner(id, name, slug, country, city, district, status)";

function mapProductCards(
  rows: ProductListRow[],
  signedByProduct: Awaited<ReturnType<typeof getSignedProductImages>>,
): PublicProductCard[] {
  return rows.map((product) => {
    const firstImage = signedByProduct[product.id]?.[0];
    return {
      id: product.id,
      name: product.name,
      category: product.category,
      currency: product.currency as string,
      priceRwf: product.price_rwf,
      stockQuantity: product.stock_quantity,
      imageUrl: firstImage?.signedUrl ?? null,
      shopId: product.shop_id,
      shopName: product.shops.name,
      shopSlug: product.shops.slug,
      shopCountry: product.shops.country,
      shopCity: product.shops.city,
      shopDistrict: product.shops.district,
      publishedAt: product.published_at,
      updatedAt: product.updated_at,
    };
  });
}

function mapShopFromRow(row: ProductDetailRow["shops"]): PublicShop {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    logoUrl: row.logo_url,
    coverImageUrl: row.cover_image_url,
    category: row.category,
    brandColor: row.brand_color as PublicShop["brandColor"],
    fontFamily: row.font_family,
    settings: {
      domestic_fee: row.domestic_fee,
      international_fee: row.international_fee,
      international_enabled: row.international_enabled,
      store_layout: "classic",
      announcement: "",
    },
    openingHours: row.opening_hours,
    status: row.status as PublicShop["status"],
    addressLine: row.address_line,
    city: row.city,
    district: row.district,
    country: row.country,
    latitude: row.latitude,
    longitude: row.longitude,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    contactWhatsapp: row.contact_whatsapp,
    websiteUrl: row.website_url,
    updatedAt: row.updated_at,
  };
}

export async function getPublicProducts(
  options: {
    query?: string | string[] | null;
    category?: string | string[] | null;
    shop?: string | string[] | null;
    shopId?: string | null;
    country?: string;
    currency?: string;
    inStock?: boolean;
    sort?: string | string[] | null;
    page?: string | string[] | number | null;
    pageSize?: string | string[] | number | null;
  } = {},
): Promise<{
  data: PublicProductCard[];
  total: number;
  page: number;
  pageSize: number;
  error: string | null;
}> {
  const normalized = normalizePublicProductQuery(options);
  const empty = {
    data: [] as PublicProductCard[],
    total: 0,
    page: normalized.page,
    pageSize: normalized.pageSize,
    error: null as string | null,
  };

  if (!getPublicSupabaseConfig()) {
    return { ...empty, error: "Marketplace services are not connected yet." };
  }

  try {
    const supabase = await createClient();

    let shopId = options.shopId ?? null;
    if (!shopId && normalized.shop) {
      const shop = await getPublicShopBySlug(normalized.shop);
      if (!shop) return empty;
      shopId = shop.id;
    }

    const from = (normalized.page - 1) * normalized.pageSize;
    const to = from + normalized.pageSize - 1;

    let request = supabase
      .from("products")
      .select(PRODUCT_LIST_SELECT, { count: "exact" })
      .eq("status", "published")
      .in("shops.status", [...PUBLIC_SHOP_STATUSES]);
    if (options.country) request = request.eq("shops.country", options.country);
    if (options.currency) request = request.eq("currency", options.currency);
    else if (normalized.sort.startsWith("price_"))
      request = request.order("currency");
    request = request
      .order(
        normalized.sort === "price_asc" || normalized.sort === "price_desc"
          ? "price_rwf"
          : normalized.sort === "name"
            ? "name"
            : "published_at",
        {
          ascending:
            normalized.sort === "price_asc" || normalized.sort === "name",
          nullsFirst: false,
        },
      )
      .order("id", { ascending: false })
      .range(from, to);

    if (options.inStock) request = request.gt("stock_quantity", 0);
    if (normalized.category) {
      request = request.eq("category", normalized.category);
    }
    if (shopId) {
      request = request.eq("shop_id", shopId);
    }
    if (normalized.query) {
      request = request.or(
        `name.ilike.%${normalized.query}%,description.ilike.%${normalized.query}%`,
      );
    }

    const { data, count, error } = await request.returns<ProductListRow[]>();

    if (error || !data) {
      console.error("Unable to load public products.", error);
      return {
        ...empty,
        error:
          "We could not load products right now. Please try again shortly.",
      };
    }

    const signedByProduct = await getSignedProductImages(
      data.map((product) => product.id),
    );

    const items: PublicProductCard[] = mapProductCards(data, signedByProduct);

    return {
      data: items,
      total: count ?? items.length,
      page: normalized.page,
      pageSize: normalized.pageSize,
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load public products.", error);
    return {
      ...empty,
      error: "We could not load products right now. Please try again shortly.",
    };
  }
}

/**
 * Counts published products per category for one shop's public storefront.
 * Uses the session-scoped client so RLS still decides what is visible.
 */
export async function getShopCategoryCounts(
  shopId: string,
): Promise<Array<{ category: string; count: number }>> {
  if (!getPublicSupabaseConfig() || !UUID_PATTERN.test(shopId)) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("products")
      .select("category")
      .eq("shop_id", shopId)
      .eq("status", "published")
      .returns<Array<{ category: string }>>();

    if (error || !data) {
      if (error) console.error("Unable to load shop categories.", error);
      return [];
    }

    const counts = new Map<string, number>();
    for (const row of data) {
      counts.set(row.category, (counts.get(row.category) ?? 0) + 1);
    }

    return [...counts.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load shop categories.", error);
    return [];
  }
}

/**
 * Real best-selling published products for one public shop, ranked by units on
 * non-cancelled orders. Returns an empty list when no sales data exists or the
 * aggregate function is unavailable, so the storefront can hide the section.
 */
export async function getShopBestSellers(
  shopId: string,
  limit = 4,
): Promise<PublicProductCard[]> {
  if (!getPublicSupabaseConfig() || !UUID_PATTERN.test(shopId)) return [];

  try {
    const supabase = await createClient();
    const { data: rankedData, error } = await supabase.rpc(
      "public_shop_best_sellers",
      {
        p_shop_id: shopId,
        p_limit: limit,
      },
    );
    const ranked = rankedData as unknown as Array<{
      product_id: string;
      units_sold: number | string;
    }> | null;

    if (error || !ranked?.length) {
      if (error) console.error("Unable to load best sellers.", error);
      return [];
    }

    const ids = ranked
      .map((row) => row.product_id)
      .filter((id) => UUID_PATTERN.test(id))
      .slice(0, limit);
    if (ids.length === 0) return [];

    const { data, error: productsError } = await supabase
      .from("products")
      .select(PRODUCT_LIST_SELECT)
      .in("id", ids)
      .eq("shop_id", shopId)
      .eq("status", "published")
      .returns<ProductListRow[]>();

    if (productsError || !data) {
      if (productsError) console.error("Unable to load best seller products.", productsError);
      return [];
    }

    const signedByProduct = await getSignedProductImages(
      data.map((product) => product.id),
    );
    const byId = new Map(
      mapProductCards(data, signedByProduct).map((product) => [product.id, product]),
    );

    return ids
      .map((id) => byId.get(id))
      .filter((product): product is PublicProductCard => Boolean(product));
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load best sellers.", error);
    return [];
  }
}

export async function getPublicProductById(
  productId: string,
): Promise<{ data: PublicProductDetail | null; error: string | null }> {
  if (!getPublicSupabaseConfig()) {
    return { data: null, error: "Marketplace services are not connected yet." };
  }

  if (!UUID_PATTERN.test(productId)) {
    return { data: null, error: null };
  }

  try {
    const supabase = await createClient();

    const { data: rows, error } = await supabase
      .from("products")
      .select(
        "id, shop_id, name, description, category, currency, price_rwf, stock_quantity, status, published_at, created_at, updated_at, shops!inner(id, owner_id, name, slug, description, category, brand_color, font_family, domestic_fee,international_fee,international_enabled,opening_hours, logo_url, cover_image_url, status, address_line, city, district, country, latitude, longitude, contact_email, contact_phone, contact_whatsapp, website_url, updated_at)",
      )
      .eq("id", productId)
      .eq("status", "published")
      .in("shops.status", [...PUBLIC_SHOP_STATUSES])
      .limit(1)
      .returns<ProductDetailRow[]>();

    if (error) {
      console.error("Unable to load public product.", error);
      return {
        data: null,
        error:
          "We could not load this product right now. Please try again shortly.",
      };
    }

    const row = rows?.[0];
    if (!row) return { data: null, error: null };

    const { data: imageRows, error: imageError } = await supabase
      .from("product_images")
      .select("id, product_id, object_path, alt_text, position")
      .eq("product_id", productId)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true })
      .returns<
        Array<{
          id: string;
          product_id: string;
          object_path: string;
          alt_text: string | null;
          position: number;
        }>
      >();

    if (imageError) {
      console.error("Unable to load product images.", imageError);
    }

    const signed = await getSignedProductImages([productId]);
    const signedById = new Map(
      (signed[productId] ?? []).map((image) => [image.id, image.signedUrl]),
    );

    const images: PublicProductImage[] = (imageRows ?? []).map((image) => ({
      id: image.id,
      altText: image.alt_text,
      signedUrl: signedById.get(image.id) ?? null,
    }));

    return {
      data: {
        id: row.id,
        name: row.name,
        description: row.description,
        category: row.category,
        currency: row.currency as string,
        priceRwf: row.price_rwf,
        stockQuantity: row.stock_quantity,
        available: row.stock_quantity > 0,
        publishedAt: row.published_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        images,
        shop: mapShopFromRow(row.shops),
      },
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load public product.", error);
    return {
      data: null,
      error:
        "We could not load this product right now. Please try again shortly.",
    };
  }
}
