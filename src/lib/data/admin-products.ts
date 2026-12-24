import "server-only";

import { unstable_rethrow } from "next/navigation";

import { getSignedProductImages } from "@/lib/products/signed-urls";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type {
  AuditEntry,
  PlatformShop,
  ProductRow,
  ProductStatus,
  ShopStatus,
} from "@/types/domain";
import { PRODUCT_STATUSES } from "@/types/domain";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ADMIN_PRODUCT_ERROR =
  "We could not load product data right now. Refresh the page to try again.";

export interface AdminProductListItem {
  id: string;
  name: string;
  category: string;
  currency: string;
  priceRwf: number;
  stockQuantity: number;
  status: ProductStatus;
  imageUrl: string | null;
  shopId: string;
  shopName: string;
  shopSlug: string;
  shopStatus: ShopStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProductImage {
  id: string;
  altText: string | null;
  signedUrl: string | null;
}

export interface AdminProductDetail {
  product: ProductRow;
  shop: PlatformShop;
  images: AdminProductImage[];
  audit: AuditEntry[];
}

function sanitizeTerm(value: string | null | undefined): string {
  return (value ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9\s@._+-]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 80);
}

async function loadProfileMap(
  ids: string[],
): Promise<
  Map<
    string,
    { id: string; full_name: string; email: string; phone: string | null }
  >
> {
  const map = new Map();
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return map;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, phone")
    .in("id", unique)
    .returns<
      Array<{
        id: string;
        full_name: string;
        email: string;
        phone: string | null;
      }>
    >();
  (data ?? []).forEach((profile) => map.set(profile.id, profile));
  return map;
}

export async function getAdminProducts(
  options: {
    status?: string | null;
    category?: string | null;
    query?: string | null;
    shop?: string | null;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<{
  data: AdminProductListItem[];
  total: number;
  page: number;
  pageSize: number;
  error: string | null;
}> {
  const pageSize = Math.min(48, Math.max(1, options.pageSize ?? 20));
  const page = Math.max(1, options.page ?? 1);
  const empty = { data: [], total: 0, page, pageSize, error: null };

  if (!getPublicSupabaseConfig()) {
    return { ...empty, error: "Marketplace services are not connected yet." };
  }

  try {
    const supabase = await createClient();

    let shopIds: string[] | null = null;
    const shopTerm = sanitizeTerm(options.shop);
    if (shopTerm) {
      const { data: shopRows, error: shopError } = await supabase
        .from("shops")
        .select("id")
        .or(`name.ilike.%${shopTerm}%,slug.ilike.%${shopTerm}%`)
        .limit(200)
        .returns<Array<{ id: string }>>();
      if (shopError) {
        console.error("Unable to filter products by shop.", shopError);
        return { ...empty, error: ADMIN_PRODUCT_ERROR };
      }
      shopIds = (shopRows ?? []).map((row) => row.id);
      if (shopIds.length === 0) return empty;
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let request = supabase
      .from("products")
      .select(
        "id, shop_id, name, category, currency, price_rwf, stock_quantity, status, created_at, updated_at, shops!inner(id, name, slug, status)",
        { count: "exact" },
      )
      .order("updated_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);

    if (
      options.status &&
      (PRODUCT_STATUSES as readonly string[]).includes(options.status)
    ) {
      request = request.eq("status", options.status as ProductStatus);
    }
    if (options.category) {
      request = request.eq("category", options.category);
    }
    if (shopIds) {
      request = request.in("shop_id", shopIds);
    }
    const queryTerm = sanitizeTerm(options.query);
    if (queryTerm) {
      const { data: matchingShops } = await supabase
        .from("shops")
        .select("id")
        .ilike("name", `%${queryTerm}%`)
        .limit(200)
        .returns<Array<{ id: string }>>();
      const shopIdsForQuery = (matchingShops ?? []).map((row) => row.id);
      const orParts = [`name.ilike.%${queryTerm}%`, `sku.ilike.%${queryTerm}%`];
      if (shopIdsForQuery.length > 0) {
        orParts.push(`shop_id.in.(${shopIdsForQuery.join(",")})`);
      }
      request = request.or(orParts.join(","));
    }

    const { data, count, error } = await request.returns<
      Array<{
        id: string;
        shop_id: string;
        name: string;
        category: string;
        currency: string;
        price_rwf: number;
        stock_quantity: number;
        status: ProductStatus;
        created_at: string;
        updated_at: string;
        shops: { id: string; name: string; slug: string; status: ShopStatus };
      }>
    >();

    if (error || !data) {
      console.error("Unable to load admin products.", error);
      return { ...empty, error: ADMIN_PRODUCT_ERROR };
    }

    const signedByProduct = await getSignedProductImages(
      data.map((row) => row.id),
    );

    const items: AdminProductListItem[] = data.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      currency: row.currency as string,
      priceRwf: row.price_rwf,
      stockQuantity: row.stock_quantity,
      status: row.status,
      imageUrl: signedByProduct[row.id]?.[0]?.signedUrl ?? null,
      shopId: row.shop_id,
      shopName: row.shops.name,
      shopSlug: row.shops.slug,
      shopStatus: row.shops.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    return {
      data: items,
      total: count ?? items.length,
      page,
      pageSize,
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load admin products.", error);
    return { ...empty, error: ADMIN_PRODUCT_ERROR };
  }
}

export async function getAdminProductDetail(productId: string): Promise<{
  data: AdminProductDetail | null;
  error: string | null;
}> {
  if (!getPublicSupabaseConfig()) {
    return { data: null, error: "Marketplace services are not connected yet." };
  }
  if (!UUID_PATTERN.test(productId)) return { data: null, error: null };

  try {
    const supabase = await createClient();

    const { data: productRows, error: productError } = await supabase
      .from("products")
      .select("*")
      .eq("id", productId)
      .limit(1)
      .returns<ProductRow[]>();

    if (productError) {
      console.error("Unable to load admin product.", productError);
      return { data: null, error: ADMIN_PRODUCT_ERROR };
    }
    const product = productRows?.[0];
    if (!product) return { data: null, error: null };

    const [shopResult, imageResult, auditResult] = await Promise.all([
      supabase
        .from("shops")
        .select(
          "id, owner_id, name, slug, description, category, brand_color, font_family, opening_hours, logo_url, cover_image_url, status, address_line, city, district, country, latitude, longitude, contact_email, contact_phone, contact_whatsapp, website_url, submitted_at, reviewed_at, created_at, updated_at",
        )
        .eq("id", product.shop_id)
        .limit(1)
        .returns<
          Array<{
            id: string;
            owner_id: string;
            name: string;
            slug: string;
            description: string | null;
            category: string | null;
            brand_color: string;
            font_family: string;
            opening_hours: string | null;
            logo_url: string | null;
            cover_image_url: string | null;
            status: ShopStatus;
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
            submitted_at: string | null;
            reviewed_at: string | null;
            created_at: string;
            updated_at: string;
          }>
        >(),
      supabase
        .from("product_images")
        .select("id, alt_text, position")
        .eq("product_id", productId)
        .order("position", { ascending: true })
        .order("created_at", { ascending: true })
        .returns<
          Array<{ id: string; alt_text: string | null; position: number }>
        >(),
      supabase
        .from("audit_logs")
        .select(
          "id, actor_id, action, entity_type, entity_id, metadata, created_at, correlation_id, reason, previous_state, new_state",
        )
        .eq("entity_type", "product")
        .eq("entity_id", productId)
        .order("created_at", { ascending: false })
        .limit(30)
        .returns<
          Array<{
            id: string;
            actor_id: string | null;
            action: string;
            entity_type: string;
            entity_id: string | null;
            metadata: Record<string, unknown>;
            created_at: string;
            correlation_id: string | null;
            reason: string | null;
            previous_state: Record<string, unknown> | null;
            new_state: Record<string, unknown> | null;
          }>
        >(),
    ]);

    if (shopResult.error || !shopResult.data?.[0]) {
      console.error("Unable to load product shop.", shopResult.error);
      return { data: null, error: ADMIN_PRODUCT_ERROR };
    }
    const shopRow = shopResult.data[0];

    const signed = await getSignedProductImages([productId]);
    const signedById = new Map(
      (signed[productId] ?? []).map((image) => [image.id, image.signedUrl]),
    );

    const images: AdminProductImage[] = (imageResult.data ?? []).map(
      (image) => ({
        id: image.id,
        altText: image.alt_text,
        signedUrl: signedById.get(image.id) ?? null,
      }),
    );

    const profiles = await loadProfileMap([
      shopRow.owner_id,
      product.suspended_by ?? "",
      ...(auditResult.data ?? []).map((entry) => entry.actor_id ?? ""),
    ]);

    const owner = profiles.get(shopRow.owner_id);

    const shop: PlatformShop = {
      id: shopRow.id,
      ownerId: shopRow.owner_id,
      name: shopRow.name,
      slug: shopRow.slug,
      description: shopRow.description,
      category: shopRow.category,
      brandColor: shopRow.brand_color as PlatformShop["brandColor"],
      fontFamily: shopRow.font_family,
      openingHours: shopRow.opening_hours,
      logoUrl: shopRow.logo_url,
      coverImageUrl: shopRow.cover_image_url,
      status: shopRow.status,
      addressLine: shopRow.address_line,
      city: shopRow.city,
      district: shopRow.district,
      country: shopRow.country,
      latitude: shopRow.latitude,
      longitude: shopRow.longitude,
      contactEmail: shopRow.contact_email,
      contactPhone: shopRow.contact_phone,
      contactWhatsapp: shopRow.contact_whatsapp,
      websiteUrl: shopRow.website_url,
      submittedAt: shopRow.submitted_at,
      reviewedAt: shopRow.reviewed_at,
      createdAt: shopRow.created_at,
      updatedAt: shopRow.updated_at,
      ownerName: owner?.full_name ?? "Unknown owner",
      ownerEmail: owner?.email ?? "—",
    };

    const audit: AuditEntry[] = (auditResult.data ?? []).map((row) => ({
      id: row.id,
      action: row.action,
      metadata: row.metadata ?? {},
      createdAt: row.created_at,
      actorName: row.actor_id
        ? (profiles.get(row.actor_id)?.full_name ?? "Administrator")
        : null,
      correlationId: row.correlation_id ?? undefined,
      reason: row.reason,
      previousState: row.previous_state,
      newState: row.new_state,
    }));

    return {
      data: { product, shop, images, audit },
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load admin product detail.", error);
    return { data: null, error: ADMIN_PRODUCT_ERROR };
  }
}
