import { auth } from "@clerk/nextjs/server";
import "server-only";

import { unstable_rethrow } from "next/navigation";

import { getSignedProductImages } from "@/lib/products/signed-urls";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type {
  ProductImageRow,
  ProductRow,
  ProductStatus,
  ShopStatus,
} from "@/types/domain";
import { PRODUCT_STATUSES } from "@/types/domain";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PRODUCT_COLUMNS = [
  "id",
  "shop_id",
  "created_by",
  "name",
  "description",
  "category",
  "currency",
  "price_rwf",
  "stock_quantity",
  "sku",
  "status",
  "published_at",
  "archived_at",
  "suspended_at",
  "suspended_by",
  "suspended_from_status",
  "suspension_reason",
  "created_at",
  "updated_at",
].join(", ");

const PRODUCT_IMAGE_COLUMNS = [
  "id",
  "product_id",
  "uploaded_by",
  "object_path",
  "alt_text",
  "position",
  "created_at",
].join(", ");

const MANAGER_ROLES = new Set(["owner", "manager"]);

interface ShopMembershipRow {
  id: string;
  name: string;
  slug: string;
  status: ShopStatus;
  currency: string;
  owner_id: string;
  shop_members: Array<{
    user_id: string;
    member_role: string;
  }>;
}

export interface SellerProductShop {
  id: string;
  name: string;
  slug: string;
  status: ShopStatus;
  currency: string;
  /** True when this seller may create, edit and publish products here. */
  canManage: boolean;
}

export interface SellerProductContext {
  userId: string;
  isApprovedSeller: boolean;
  shops: SellerProductShop[];
  /** Shops where this seller can create new products right now. */
  manageableShopIds: string[];
}

export interface SellerProductListItem {
  id: string;
  shopId: string;
  shopName: string;
  shopSlug: string;
  shopStatus: ShopStatus;
  name: string;
  category: string;
  currency: string;
  priceRwf: number;
  stockQuantity: number;
  sku: string | null;
  status: ProductStatus;
  imageUrl: string | null;
  canEdit: boolean;
  updatedAt: string;
}

export interface SellerProductImage {
  id: string;
  productId: string;
  objectPath: string;
  altText: string | null;
  position: number;
  signedUrl: string | null;
}

export interface SellerProductDetail {
  product: ProductRow;
  shop: SellerProductShop;
  images: SellerProductImage[];
  canManage: boolean;
}

export interface SellerProductCounts {
  total: number;
  counts: Record<ProductStatus, number>;
}

function normalizeSearch(value: string | undefined): string {
  return (value ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 80);
}

/**
 * Resolve the signed-in user's shop memberships, whether their seller profile
 * is approved, and which shops allow product management. Staff memberships are
 * included for read-only visibility but never marked manageable.
 */
export async function getSellerProductContext(): Promise<{
  data: SellerProductContext | null;
  error: string | null;
}> {
  if (!getPublicSupabaseConfig()) {
    return { data: null, error: "Marketplace services are not connected yet." };
  }

  try {
    const supabase = await createClient();
    const { userId } = await auth();

    if (!userId) {
      return {
        data: null,
        error: "Your session has expired. Sign in again to manage products.",
      };
    }

    const [shopsResult, sellerResult] = await Promise.all([
      supabase
        .from("shops")
        .select(
          "id, name, slug, currency, status, owner_id, shop_members!inner(user_id, member_role)",
        )
        .eq("shop_members.user_id", userId)
        .order("name", { ascending: true })
        .limit(200)
        .returns<ShopMembershipRow[]>(),
      supabase
        .from("seller_profiles")
        .select("seller_status")
        .eq("user_id", userId)
        .limit(1)
        .returns<Array<{ seller_status: string }>>(),
    ]);

    if (shopsResult.error) {
      console.error(
        "Unable to load seller shop memberships.",
        shopsResult.error,
      );
      return {
        data: null,
        error:
          "We could not load your shops right now. Refresh the page to try again.",
      };
    }

    if (sellerResult.error) {
      console.error(
        "Unable to load seller profile status.",
        sellerResult.error,
      );
    }

    const isApprovedSeller =
      sellerResult.data?.[0]?.seller_status === "approved";

    const shops: SellerProductShop[] = (shopsResult.data ?? []).map((row) => {
      const membership = row.shop_members.find(
        (member) => member.user_id === userId,
      );
      const isManager =
        row.owner_id === userId ||
        (membership ? MANAGER_ROLES.has(membership.member_role) : false);
      const shopOpen = row.status !== "suspended" && row.status !== "closed";

      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        currency: row.currency,
        status: row.status,
        canManage: isApprovedSeller && isManager && shopOpen,
      };
    });

    return {
      data: {
        userId,
        isApprovedSeller,
        shops,
        manageableShopIds: shops
          .filter((shop) => shop.canManage)
          .map((shop) => shop.id),
      },
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load seller product context.", error);
    return {
      data: null,
      error:
        "We could not load your products right now. Refresh the page to try again.",
    };
  }
}

/** Real product counts for the shops the signed-in user belongs to. */
export async function getSellerProductCounts(
  context: SellerProductContext,
): Promise<SellerProductCounts> {
  const empty: SellerProductCounts = {
    total: 0,
    counts: { draft: 0, published: 0, archived: 0, suspended: 0 },
  };

  const shopIds = context.shops.map((shop) => shop.id);
  if (!getPublicSupabaseConfig() || shopIds.length === 0) return empty;

  try {
    const supabase = await createClient();

    const results = await Promise.all(
      PRODUCT_STATUSES.map(async (status) => {
        const { count, error } = await supabase
          .from("products")
          .select("id", { count: "exact", head: true })
          .in("shop_id", shopIds)
          .eq("status", status);

        if (error) {
          console.error("Unable to count products.", error);
          return [status, 0] as const;
        }

        return [status, count ?? 0] as const;
      }),
    );

    const counts = { ...empty.counts };
    for (const [status, count] of results) {
      counts[status] = count;
    }

    const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
    return { total, counts };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to count products.", error);
    return empty;
  }
}

/**
 * Product list for the signed-in seller workspace. Rows are restricted to the
 * user's member shops and RLS still applies. Signed image URLs are generated
 * per request and never persisted.
 */
export async function getSellerProducts(
  context: SellerProductContext,
  options: {
    query?: string;
    status?: ProductStatus | null;
    shopId?: string | null;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<{
  data: SellerProductListItem[];
  total: number;
  page: number;
  pageSize: number;
  error: string | null;
}> {
  const pageSize = Math.min(48, Math.max(1, options.pageSize ?? 12));
  const page = Math.max(1, options.page ?? 1);
  const empty = { data: [], total: 0, page, pageSize, error: null };

  if (!getPublicSupabaseConfig()) {
    return {
      ...empty,
      error: "Marketplace services are not connected yet.",
    };
  }

  const memberShops = context.shops;
  if (memberShops.length === 0) return empty;

  const memberIds = memberShops.map((shop) => shop.id);
  const shopId =
    options.shopId && memberIds.includes(options.shopId)
      ? options.shopId
      : null;
  const status =
    options.status && PRODUCT_STATUSES.includes(options.status)
      ? options.status
      : null;
  const query = normalizeSearch(options.query);

  try {
    const supabase = await createClient();
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let request = supabase
      .from("products")
      .select(PRODUCT_COLUMNS, { count: "exact" })
      .in("shop_id", memberIds)
      .order("updated_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);

    if (shopId) request = request.eq("shop_id", shopId);
    if (status) request = request.eq("status", status);
    if (query) {
      request = request.or(`name.ilike.%${query}%,sku.ilike.%${query}%`);
    }

    const { data, count, error } = await request.returns<ProductRow[]>();

    if (error || !data) {
      console.error("Unable to load seller products.", error);
      return {
        ...empty,
        error:
          "We could not load your products right now. Refresh the page to try again.",
      };
    }

    const shopById = new Map(memberShops.map((shop) => [shop.id, shop]));
    const signedByProduct = await getSignedProductImages(
      data.map((product) => product.id),
    );

    const items: SellerProductListItem[] = data.map((product) => {
      const shop = shopById.get(product.shop_id);
      const firstImage = signedByProduct[product.id]?.[0];

      return {
        id: product.id,
        shopId: product.shop_id,
        shopName: shop?.name ?? "Your shop",
        shopSlug: shop?.slug ?? "",
        shopStatus: shop?.status ?? "draft",
        name: product.name,
        category: product.category,
        currency: product.currency as string,
        priceRwf: product.price_rwf,
        stockQuantity: product.stock_quantity,
        sku: product.sku,
        status: product.status,
        imageUrl: firstImage?.signedUrl ?? null,
        canEdit: Boolean(shop?.canManage) && product.status !== "suspended",
        updatedAt: product.updated_at,
      };
    });

    return {
      data: items,
      total: count ?? items.length,
      page,
      pageSize,
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load seller products.", error);
    return {
      ...empty,
      error:
        "We could not load your products right now. Refresh the page to try again.",
    };
  }
}

/**
 * One product visible to the signed-in seller workspace. Returns null when the
 * product does not exist or belongs to a shop the user is not a member of.
 */
export async function getSellerProductById(
  context: SellerProductContext,
  productId: string,
): Promise<{
  data: SellerProductDetail | null;
  error: string | null;
}> {
  if (!getPublicSupabaseConfig()) {
    return { data: null, error: "Marketplace services are not connected yet." };
  }

  if (!UUID_PATTERN.test(productId)) {
    return { data: null, error: null };
  }

  try {
    const supabase = await createClient();

    const { data: productRows, error: productError } = await supabase
      .from("products")
      .select(PRODUCT_COLUMNS)
      .eq("id", productId)
      .limit(1)
      .returns<ProductRow[]>();

    if (productError) {
      console.error("Unable to load the product.", productError);
      return {
        data: null,
        error:
          "We could not load this product right now. Refresh the page to try again.",
      };
    }

    const product = productRows?.[0];
    if (!product) return { data: null, error: null };

    const productShop = context.shops.find(
      (item) => item.id === product.shop_id,
    );
    if (!productShop) return { data: null, error: null };

    const [imagesResult, signedByProduct] = await Promise.all([
      supabase
        .from("product_images")
        .select(PRODUCT_IMAGE_COLUMNS)
        .eq("product_id", productId)
        .order("position", { ascending: true })
        .order("created_at", { ascending: true })
        .returns<ProductImageRow[]>(),
      getSignedProductImages([productId]),
    ]);

    if (imagesResult.error) {
      console.error("Unable to load product images.", imagesResult.error);
    }

    const signedById = new Map(
      (signedByProduct[productId] ?? []).map((image) => [
        image.id,
        image.signedUrl,
      ]),
    );

    const images: SellerProductImage[] = (imagesResult.data ?? []).map(
      (image) => ({
        id: image.id,
        productId: image.product_id,
        objectPath: image.object_path,
        altText: image.alt_text,
        position: image.position,
        signedUrl: signedById.get(image.id) ?? null,
      }),
    );

    return {
      data: {
        product,
        shop: productShop,
        images,
        canManage: productShop.canManage && product.status !== "suspended",
      },
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load the product.", error);
    return {
      data: null,
      error:
        "We could not load this product right now. Refresh the page to try again.",
    };
  }
}
