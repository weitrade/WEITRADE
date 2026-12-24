import { auth } from "@clerk/nextjs/server";
import "server-only";

import { unstable_rethrow } from "next/navigation";

import type { BrandColor } from "@/config/shop-theme";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type {
  ManagedShop,
  ManagedShopDetail,
  PublicShop,
  PublicShopCard,
  ShopReviewNote,
  ShopStatus,
} from "@/types/domain";
import { PUBLIC_SHOP_STATUSES } from "@/types/domain";

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type PublicStatus = Extract<ShopStatus, "approved" | "active">;

const SHOP_COLUMNS = [
  "id",
  "owner_id",
  "name",
  "slug",
  "description",
  "category",
  "brand_color",
  "font_family",
  "domestic_fee",
  "international_fee",
  "international_enabled",
  "announcement",
  "store_layout",
  "opening_hours",
  "logo_url",
  "cover_image_url",
  "status",
  "address_line",
  "city",
  "district",
  "country",
  "currency",
  "latitude",
  "longitude",
  "contact_email",
  "contact_phone",
  "contact_whatsapp",
  "website_url",
  "submitted_at",
  "reviewed_at",
  "created_at",
  "updated_at",
].join(", ");

interface PublicShopCardRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  cover_image_url: string | null;
  category: string | null;
  brand_color: BrandColor;
  city: string | null;
  district: string | null;
  country: string;
  currency: string;
  status: PublicStatus;
  updated_at: string;
}

interface ShopSelectRow {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string | null;
  brand_color: BrandColor;
  font_family: string;
  domestic_fee: number | null;
  international_fee: number | null;
  international_enabled: boolean;
  announcement: string;
  store_layout: "classic" | "compact" | "gallery";
  opening_hours: string | null;
  logo_url: string | null;
  cover_image_url: string | null;
  status: ShopStatus;
  address_line: string | null;
  city: string | null;
  district: string | null;
  country: string;
  currency: string;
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
}

interface ShopReviewNoteRow {
  id: string;
  shop_id: string;
  status: ShopStatus;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

function settingsFor(row: ShopSelectRow, active = true) {
  return {
    domestic_fee: row.domestic_fee,
    international_fee: row.international_fee,
    international_enabled: row.international_enabled,
    announcement: active ? row.announcement : "",
    store_layout: active ? row.store_layout : ("classic" as const),
  };
}
function mapManagedShop(row: ShopSelectRow): ManagedShop {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    category: row.category,
    brandColor: row.brand_color,
    fontFamily: row.font_family,
    settings: settingsFor(row),
    openingHours: row.opening_hours,
    logoUrl: row.logo_url,
    coverImageUrl: row.cover_image_url,
    status: row.status,
    addressLine: row.address_line,
    city: row.city,
    district: row.district,
    country: row.country,
    currency: row.currency,
    latitude: row.latitude,
    longitude: row.longitude,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    contactWhatsapp: row.contact_whatsapp,
    websiteUrl: row.website_url,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Seller-facing notes cannot resolve admin profiles under RLS; use a neutral label. */
function mapSellerFacingReviewNote(row: ShopReviewNoteRow): ShopReviewNote {
  return {
    id: row.id,
    shopId: row.shop_id,
    status: row.status,
    note: row.note,
    createdBy: row.created_by,
    createdByName: row.created_by ? "Weitrade review team" : null,
    createdAt: row.created_at,
  };
}

/**
 * Latest approved/active shops for the homepage. Returns an empty list when
 * Supabase is not configured or no public shops exist yet.
 */
export async function getFeaturedShops(limit = 3): Promise<PublicShopCard[]> {
  if (!getPublicSupabaseConfig()) return [];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("shops")
      .select(
        "id, name, slug, description, logo_url, cover_image_url, category, brand_color, city, district, country, currency, status, updated_at",
      )
      .in("status", PUBLIC_SHOP_STATUSES)
      .order("updated_at", { ascending: false })
      .limit(limit)
      .returns<PublicShopCardRow[]>();

    if (error || !data) return [];

    return data.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      logoUrl: row.logo_url,
      coverImageUrl: row.cover_image_url,
      category: row.category,
      brandColor: row.brand_color,
      city: row.city,
      district: row.district,
      country: row.country,
      currency: row.currency,
      status: row.status,
      updatedAt: row.updated_at,
    }));
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load featured shops.", error);
    return [];
  }
}

/**
 * Search approved and active shops for public browsing on /search.
 */
export async function searchPublicShops(options: {
  query?: string;
  country?: string;
  currency?: string;
  category?: string;
  limit?: number;
  page?: number;
}): Promise<{ data: PublicShopCard[]; total: number; error: boolean }> {
  const failed = { data: [], total: 0, error: true };
  if (!getPublicSupabaseConfig()) return failed;

  try {
    const supabase = await createClient();
    const limit = Math.min(48, Math.max(1, options.limit ?? 24));
    const from = (Math.max(1, options.page ?? 1) - 1) * limit;
    let request = supabase
      .from("shops")
      .select(
        "id, name, slug, description, logo_url, cover_image_url, category, brand_color, city, district, country, currency, status, updated_at",
        { count: "exact" },
      )
      .in("status", PUBLIC_SHOP_STATUSES)
      .order("updated_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + limit - 1);

    if (options.currency) request = request.eq("currency", options.currency);
    if (options.country) request = request.eq("country", options.country);
    if (options.category) {
      request = request.eq("category", options.category);
    }

    const sanitized = (options.query ?? "")
      .trim()
      .replace(/[^a-zA-Z0-9\s'-]/g, " ")
      .replace(/\s+/g, " ")
      .slice(0, 80);

    if (sanitized) {
      request = request.or(
        `name.ilike.%${sanitized}%,description.ilike.%${sanitized}%,city.ilike.%${sanitized}%,district.ilike.%${sanitized}%`,
      );
    }

    const { data, count, error } = await request.returns<PublicShopCardRow[]>();
    if (error || !data) return failed;

    const shops = data.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      logoUrl: row.logo_url,
      coverImageUrl: row.cover_image_url,
      category: row.category,
      brandColor: row.brand_color,
      city: row.city,
      district: row.district,
      country: row.country,
      currency: row.currency,
      status: row.status,
      updatedAt: row.updated_at,
    }));
    return { data: shops, total: count ?? shops.length, error: false };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to search public shops.", error);
    return failed;
  }
}

/**
 * Public storefront lookup for /shop/[slug]. The explicit approved/active
 * filter means even an owner cannot use this public route to expose a private
 * draft or pending shop.
 */
export async function getPublicShopBySlug(
  slug: string,
): Promise<PublicShop | null> {
  if (!getPublicSupabaseConfig()) return null;
  if (!SLUG_PATTERN.test(slug) || slug.length > 48) return null;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("shops")
      .select(SHOP_COLUMNS)
      .eq("slug", slug)
      .in("status", PUBLIC_SHOP_STATUSES)
      .limit(1)
      .returns<ShopSelectRow[]>();

    const row = data?.[0];

    if (error || !row) return null;

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      logoUrl: row.logo_url,
      coverImageUrl: row.cover_image_url,
      category: row.category,
      brandColor: row.brand_color,
      settings: settingsFor(
        row,
        Boolean(
          (await supabase.rpc("custom_display_active", { p_shop_id: row.id }))
            .data,
        ),
      ),
      fontFamily:
        row.font_family === "manrope"
          ? "manrope"
          : ((await supabase.rpc("storefront_font", { p_shop_id: row.id }))
              .data ?? "manrope"),
      openingHours: row.opening_hours,
      status: row.status as PublicStatus,
      addressLine: row.address_line,
      city: row.city,
      district: row.district,
      country: row.country,
      currency: row.currency,
      latitude: row.latitude,
      longitude: row.longitude,
      contactEmail: row.contact_email,
      contactPhone: row.contact_phone,
      contactWhatsapp: row.contact_whatsapp,
      websiteUrl: row.website_url,
      updatedAt: row.updated_at,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load the public shop.", error);
    return null;
  }
}

/**
 * Shops the signed-in user manages (owns or is a member of).
 *
 * The public-read RLS policy ORs with the member-read policy, so a seller can
 * also SELECT other publicly visible shops under RLS. This workspace query
 * therefore identifies the caller from their verified session and explicitly
 * scopes rows to their own membership records (the owner membership row is
 * created automatically by trigger when a shop is created).
 */
export async function getManagedShops(): Promise<{
  data: ManagedShop[];
  error: string | null;
}> {
  if (!getPublicSupabaseConfig()) {
    return { data: [], error: "Marketplace services are not connected yet." };
  }

  try {
    const supabase = await createClient();
    const { userId } = await auth();

    if (!userId) {
      return {
        data: [],
        error: "Your session has expired. Sign in again to view your shops.",
      };
    }

    const { data, error } = await supabase
      .from("shops")
      .select(`${SHOP_COLUMNS}, shop_members!inner(user_id)`)
      .eq("shop_members.user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(100)
      .returns<ShopSelectRow[]>();

    if (error || !data) {
      console.error("Unable to load managed shops.", error);
      return {
        data: [],
        error:
          "We could not load your shops right now. Refresh the page to try again.",
      };
    }

    return {
      data: data.map(mapManagedShop),
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load managed shops.", error);
    return {
      data: [],
      error:
        "We could not load your shops right now. Refresh the page to try again.",
    };
  }
}

/**
 * One managed shop with its moderation history. Uses the verified session and
 * an explicit membership join so staff/managers/owners only ever load shops
 * they belong to (administrators with membership can also load them here).
 */
export async function getManagedShopById(shopId: string): Promise<{
  data: ManagedShopDetail | null;
  error: string | null;
}> {
  if (!getPublicSupabaseConfig()) {
    return { data: null, error: "Marketplace services are not connected yet." };
  }

  if (!UUID_PATTERN.test(shopId)) {
    return { data: null, error: null };
  }

  try {
    const supabase = await createClient();
    const { userId } = await auth();

    if (!userId) {
      return {
        data: null,
        error: "Your session has expired. Sign in again to view this shop.",
      };
    }

    const { data, error } = await supabase
      .from("shops")
      .select(`${SHOP_COLUMNS}, shop_members!inner(user_id)`)
      .eq("id", shopId)
      .eq("shop_members.user_id", userId)
      .limit(1)
      .returns<ShopSelectRow[]>();

    if (error) {
      console.error("Unable to load the managed shop.", error);
      return {
        data: null,
        error:
          "We could not load this shop right now. Refresh the page to try again.",
      };
    }

    const row = data?.[0];
    if (!row) return { data: null, error: null };

    const { data: noteRows, error: notesError } = await supabase
      .from("shop_review_notes")
      .select("id, shop_id, status, note, created_by, created_at")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false })
      .limit(50)
      .returns<ShopReviewNoteRow[]>();

    if (notesError) {
      console.error("Unable to load shop review notes.", notesError);
    }

    return {
      data: {
        shop: mapManagedShop(row),
        notes: (noteRows ?? []).map(mapSellerFacingReviewNote),
      },
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load the managed shop.", error);
    return {
      data: null,
      error:
        "We could not load this shop right now. Refresh the page to try again.",
    };
  }
}

export interface SellerActivityItem {
  id: string;
  shopId: string;
  shopName: string;
  status: ShopStatus;
  note: string | null;
  createdAt: string;
}

/**
 * Recent moderation activity across the given managed shops. The caller passes
 * the shops already scoped to their membership; the query is additionally
 * restricted to those shop ids and RLS still applies on every row.
 */
export async function getManagedShopActivity(
  shops: readonly Pick<ManagedShop, "id" | "name">[],
  limit = 6,
): Promise<SellerActivityItem[]> {
  if (!getPublicSupabaseConfig() || shops.length === 0) return [];

  try {
    const supabase = await createClient();
    const { userId } = await auth();
    if (!userId) return [];

    const names = new Map(shops.map((shop) => [shop.id, shop.name]));
    const { data, error } = await supabase
      .from("shop_review_notes")
      .select("id, shop_id, status, note, created_at")
      .in(
        "shop_id",
        shops.map((shop) => shop.id),
      )
      .order("created_at", { ascending: false })
      .limit(limit)
      .returns<
        Array<{
          id: string;
          shop_id: string;
          status: ShopStatus;
          note: string | null;
          created_at: string;
        }>
      >();

    if (error || !data) {
      if (error) console.error("Unable to load shop activity.", error);
      return [];
    }

    return data
      .filter((row) => names.has(row.shop_id))
      .map((row) => ({
        id: row.id,
        shopId: row.shop_id,
        shopName: names.get(row.shop_id) ?? "Your shop",
        status: row.status,
        note: row.note,
        createdAt: row.created_at,
      }));
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load shop activity.", error);
    return [];
  }
}
