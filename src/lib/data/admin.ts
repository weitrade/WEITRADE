import "server-only";

import { unstable_rethrow } from "next/navigation";

import type { BrandColor } from "@/config/shop-theme";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type {
  AdminOverview,
  AdminSellerDetail,
  AdminShopDetail,
  AuditEntry,
  PlatformSeller,
  PlatformShop,
  SellerApplication,
  SellerReviewNote,
  SellerStatus,
  ShopReviewNote,
  ShopStatus,
} from "@/types/domain";
import {
  PUBLIC_SHOP_STATUSES,
  SELLER_STATUSES,
  SHOP_STATUSES,
} from "@/types/domain";

type OwnerProfileRow = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
};

type AdminShopRow = {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string | null;
  brand_color: BrandColor;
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
};

type AdminSellerRow = {
  id: string;
  user_id: string;
  owner_full_name: string | null;
  profile_image_url: string | null;
  business_name: string;
  business_category: string | null;
  business_description: string | null;
  business_email: string;
  business_phone: string | null;
  business_type: string | null;
  website_url: string | null;
  registration_info: string | null;
  operating_status: string | null;
  business_address: string | null;
  address_description: string | null;
  province: string | null;
  district: string | null;
  sector: string | null;
  city: string | null;
  country: string;
  latitude: number | null;
  longitude: number | null;
  shop_name: string | null;
  shop_slug: string | null;
  shop_description: string | null;
  shop_logo_url: string | null;
  shop_cover_url: string | null;
  shop_brand_color: BrandColor;
  shop_contact_email: string | null;
  shop_contact_phone: string | null;
  shop_opening_hours: string | null;
  terms_accepted_at: string | null;
  submitted_at: string | null;
  current_step: number;
  seller_status: SellerStatus;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

type ShopReviewNoteRow = {
  id: string;
  shop_id: string;
  status: ShopStatus;
  note: string | null;
  created_by: string | null;
  created_at: string;
};

type SellerReviewNoteRow = {
  id: string;
  seller_profile_id: string;
  status: SellerStatus;
  note: string | null;
  created_by: string | null;
  created_at: string;
};

type AuditRow = {
  id: string;
  actor_id: string | null;
  action: string;
  metadata: Record<string, unknown>;
  created_at: string;
  correlation_id: string | null;
  reason: string | null;
  previous_state: Record<string, unknown> | null;
  new_state: Record<string, unknown> | null;
};

const ADMIN_DATA_ERROR =
  "We could not load marketplace data right now. Refresh the page to try again.";
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ADMIN_SHOP_COLUMNS = [
  "id",
  "owner_id",
  "name",
  "slug",
  "description",
  "category",
  "brand_color",
  "font_family",
  "opening_hours",
  "logo_url",
  "cover_image_url",
  "status",
  "address_line",
  "city",
  "district",
  "country",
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

const ADMIN_SELLER_COLUMNS = [
  "id",
  "user_id",
  "owner_full_name",
  "profile_image_url",
  "business_name",
  "business_category",
  "business_description",
  "business_email",
  "business_phone",
  "business_type",
  "website_url",
  "registration_info",
  "operating_status",
  "business_address",
  "address_description",
  "province",
  "district",
  "sector",
  "city",
  "country",
  "latitude",
  "longitude",
  "shop_name",
  "shop_slug",
  "shop_description",
  "shop_logo_url",
  "shop_cover_url",
  "shop_brand_color",
  "shop_contact_email",
  "shop_contact_phone",
  "shop_opening_hours",
  "terms_accepted_at",
  "submitted_at",
  "current_step",
  "seller_status",
  "reviewed_at",
  "created_at",
  "updated_at",
].join(", ");

const AUDIT_COLUMNS =
  "id, actor_id, action, metadata, created_at, correlation_id, reason, previous_state, new_state";

function sanitizeSearchTerm(value: string | null | undefined): string {
  return (value ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9\s@._+-]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 80);
}

async function loadProfileMap(
  ids: string[],
): Promise<Map<string, OwnerProfileRow>> {
  const map = new Map<string, OwnerProfileRow>();
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));

  if (uniqueIds.length === 0) return map;

  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, phone")
    .in("id", uniqueIds)
    .returns<OwnerProfileRow[]>();

  (data ?? []).forEach((profile) => map.set(profile.id, profile));
  return map;
}

function mapAdminShop(
  row: AdminShopRow,
  owner: OwnerProfileRow | undefined,
): PlatformShop {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    category: row.category,
    brandColor: row.brand_color,
    fontFamily: row.font_family,
    openingHours: row.opening_hours,
    logoUrl: row.logo_url,
    coverImageUrl: row.cover_image_url,
    status: row.status,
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
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ownerName: owner?.full_name ?? "Unknown owner",
    ownerEmail: owner?.email ?? "—",
  };
}

function mapAdminSeller(
  row: AdminSellerRow,
  owner: OwnerProfileRow | undefined,
  reviewNotes: SellerReviewNote[],
): PlatformSeller {
  const application: SellerApplication = {
    id: row.id,
    ownerFullName: row.owner_full_name,
    profileImageUrl: row.profile_image_url,
    businessName: row.business_name,
    businessCategory: row.business_category,
    businessDescription: row.business_description,
    businessEmail: row.business_email,
    businessPhone: row.business_phone,
    businessType: row.business_type,
    websiteUrl: row.website_url,
    registrationInfo: row.registration_info,
    operatingStatus: row.operating_status,
    businessAddress: row.business_address,
    addressDescription: row.address_description,
    province: row.province,
    district: row.district,
    sector: row.sector,
    city: row.city,
    country: row.country,
    latitude: row.latitude,
    longitude: row.longitude,
    shopName: row.shop_name,
    shopSlug: row.shop_slug,
    shopDescription: row.shop_description,
    shopLogoUrl: row.shop_logo_url,
    shopCoverUrl: row.shop_cover_url,
    shopBrandColor: row.shop_brand_color,
    shopContactEmail: row.shop_contact_email,
    shopContactPhone: row.shop_contact_phone,
    shopOpeningHours: row.shop_opening_hours,
    termsAcceptedAt: row.terms_accepted_at,
    submittedAt: row.submitted_at,
    currentStep: row.current_step,
    status: row.seller_status,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    reviewNotes,
  };

  return {
    ...application,
    ownerName: owner?.full_name ?? "Unknown owner",
    ownerEmail: owner?.email ?? "—",
  };
}

/**
 * Real counts and small review queues for the admin dashboard. Follows the
 * caller's RLS policies; only administrators can read these rows.
 */
export async function getAdminOverview(): Promise<{
  data: AdminOverview | null;
  error: string | null;
}> {
  if (!getPublicSupabaseConfig())
    return { data: null, error: "Marketplace services are not connected yet." };

  try {
    const supabase = await createClient();

    const countOf = (
      table: "profiles" | "seller_profiles" | "shops" | "user_roles",
      column = "id",
    ) => supabase.from(table).select(column, { count: "exact", head: true });

    const [
      profilesCount,
      customersCount,
      sellersCount,
      verifiedSellersCount,
      shopsCount,
      approvedShopsCount,
      pendingShopsCount,
      activeShopsCount,
      suspendedShopsCount,
      pendingSellersCount,
      changesRequestedSellersCount,
      adminsCount,
      pendingShopRows,
      pendingSellerRows,
    ] = await Promise.all([
      countOf("profiles"),
      countOf("user_roles").eq("role", "customer"),
      countOf("seller_profiles"),
      countOf("seller_profiles").eq(
        "seller_status",
        "approved" satisfies SellerStatus,
      ),
      countOf("shops"),
      countOf("shops").eq("status", "approved" satisfies ShopStatus),
      countOf("shops").eq("status", "pending_review" satisfies ShopStatus),
      countOf("shops").eq("status", "active" satisfies ShopStatus),
      countOf("shops").eq("status", "suspended" satisfies ShopStatus),
      countOf("seller_profiles").eq(
        "seller_status",
        "pending" satisfies SellerStatus,
      ),
      countOf("seller_profiles").eq(
        "seller_status",
        "changes_requested" satisfies SellerStatus,
      ),
      countOf("user_roles").eq("role", "admin"),
      supabase
        .from("shops")
        .select("id, owner_id, name, slug, status, updated_at")
        .in("status", [
          "pending_review",
          "changes_requested",
        ] satisfies ShopStatus[])
        .order("updated_at", { ascending: false })
        .limit(5)
        .returns<
          Array<{
            id: string;
            owner_id: string;
            name: string;
            slug: string;
            status: ShopStatus;
            updated_at: string;
          }>
        >(),
      supabase
        .from("seller_profiles")
        .select("id, user_id, business_name, seller_status, created_at")
        .in("seller_status", [
          "pending",
          "changes_requested",
        ] satisfies SellerStatus[])
        .order("created_at", { ascending: false })
        .limit(5)
        .returns<
          Array<{
            id: string;
            user_id: string;
            business_name: string;
            seller_status: SellerStatus;
            created_at: string;
          }>
        >(),
    ]);

    const failed = [
      profilesCount,
      customersCount,
      sellersCount,
      verifiedSellersCount,
      shopsCount,
      approvedShopsCount,
      pendingShopsCount,
      activeShopsCount,
      suspendedShopsCount,
      pendingSellersCount,
      changesRequestedSellersCount,
      adminsCount,
      pendingShopRows,
      pendingSellerRows,
    ].some((result) => result.error);

    if (failed) {
      console.error("Admin overview queries failed.", {
        profiles: profilesCount.error,
        customers: customersCount.error,
        sellers: sellersCount.error,
        verifiedSellers: verifiedSellersCount.error,
        shops: shopsCount.error,
        approvedShops: approvedShopsCount.error,
        pendingShops: pendingShopsCount.error,
        activeShops: activeShopsCount.error,
        suspendedShops: suspendedShopsCount.error,
        pendingSellers: pendingSellersCount.error,
        changesRequestedSellers: changesRequestedSellersCount.error,
        admins: adminsCount.error,
        pendingShopRows: pendingShopRows.error,
        pendingSellerRows: pendingSellerRows.error,
      });
      return { data: null, error: ADMIN_DATA_ERROR };
    }

    const ownerIds = [
      ...(pendingShopRows.data ?? []).map((row) => row.owner_id),
      ...(pendingSellerRows.data ?? []).map((row) => row.user_id),
    ];
    const owners = await loadProfileMap(ownerIds);

    return {
      data: {
        counts: {
          profiles: profilesCount.count ?? 0,
          users: profilesCount.count ?? 0,
          customers: customersCount.count ?? 0,
          sellers: sellersCount.count ?? 0,
          verifiedSellers: verifiedSellersCount.count ?? 0,
          shops: shopsCount.count ?? 0,
          approvedShops: approvedShopsCount.count ?? 0,
          pendingShops: pendingShopsCount.count ?? 0,
          activeShops: activeShopsCount.count ?? 0,
          suspendedShops: suspendedShopsCount.count ?? 0,
          pendingSellers: pendingSellersCount.count ?? 0,
          changesRequestedSellers: changesRequestedSellersCount.count ?? 0,
          admins: adminsCount.count ?? 0,
        },
        pendingShops: (pendingShopRows.data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          slug: row.slug,
          status: row.status,
          ownerName: owners.get(row.owner_id)?.full_name ?? "Unknown owner",
          updatedAt: row.updated_at,
        })),
        pendingSellers: (pendingSellerRows.data ?? []).map((row) => ({
          id: row.id,
          businessName: row.business_name,
          status: row.seller_status,
          ownerName: owners.get(row.user_id)?.full_name ?? "Unknown owner",
          createdAt: row.created_at,
        })),
      },
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Admin overview failed.", error);
    return { data: null, error: ADMIN_DATA_ERROR };
  }
}

export async function getAdminShops(
  statusFilter?: string | null,
  search?: string | null,
): Promise<{
  data: PlatformShop[];
  error: string | null;
}> {
  if (!getPublicSupabaseConfig())
    return { data: [], error: "Marketplace services are not connected yet." };

  try {
    const supabase = await createClient();
    let query = supabase
      .from("shops")
      .select(ADMIN_SHOP_COLUMNS)
      .order("updated_at", { ascending: false })
      .limit(200);

    if (
      statusFilter &&
      (SHOP_STATUSES as readonly string[]).includes(statusFilter)
    ) {
      query = query.eq("status", statusFilter as ShopStatus);
    }

    const term = sanitizeSearchTerm(search);
    if (term) {
      query = query.or(
        `name.ilike.%${term}%,slug.ilike.%${term}%,city.ilike.%${term}%`,
      );
    }

    const { data, error } = await query.returns<AdminShopRow[]>();

    if (error || !data) {
      console.error("Unable to load admin shops.", error);
      return { data: [], error: ADMIN_DATA_ERROR };
    }

    const owners = await loadProfileMap(data.map((row) => row.owner_id));

    return {
      data: data.map((row) => mapAdminShop(row, owners.get(row.owner_id))),
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load admin shops.", error);
    return { data: [], error: ADMIN_DATA_ERROR };
  }
}

export async function getAdminSellers(
  statusFilter?: string | null,
  search?: string | null,
): Promise<{
  data: PlatformSeller[];
  error: string | null;
}> {
  if (!getPublicSupabaseConfig())
    return { data: [], error: "Marketplace services are not connected yet." };

  try {
    const supabase = await createClient();
    let query = supabase
      .from("seller_profiles")
      .select(ADMIN_SELLER_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(200);

    if (
      statusFilter &&
      (SELLER_STATUSES as readonly string[]).includes(statusFilter)
    ) {
      query = query.eq("seller_status", statusFilter as SellerStatus);
    }

    const term = sanitizeSearchTerm(search);
    if (term) {
      query = query.or(
        `business_name.ilike.%${term}%,owner_full_name.ilike.%${term}%,business_email.ilike.%${term}%,shop_name.ilike.%${term}%`,
      );
    }

    const { data, error } = await query.returns<AdminSellerRow[]>();

    if (error || !data) {
      console.error("Unable to load admin sellers.", error);
      return { data: [], error: ADMIN_DATA_ERROR };
    }

    const [owners, notesResult] = await Promise.all([
      loadProfileMap(data.map((row) => row.user_id)),
      data.length > 0
        ? supabase
            .from("seller_review_notes")
            .select(
              "id, seller_profile_id, status, note, created_by, created_at",
            )
            .in(
              "seller_profile_id",
              data.map((row) => row.id),
            )
            .order("created_at", { ascending: false })
            .limit(500)
            .returns<SellerReviewNoteRow[]>()
        : Promise.resolve({ data: [] as SellerReviewNoteRow[], error: null }),
    ]);

    if (notesResult.error) {
      console.error(
        "Unable to load seller review notes list.",
        notesResult.error,
      );
    }

    const notesBySeller = new Map<string, SellerReviewNote[]>();
    for (const note of notesResult.data ?? []) {
      const list = notesBySeller.get(note.seller_profile_id) ?? [];
      list.push({
        id: note.id,
        status: note.status,
        note: note.note,
        createdBy: note.created_by,
        createdByName: null,
        createdAt: note.created_at,
      });
      notesBySeller.set(note.seller_profile_id, list);
    }

    return {
      data: data.map((row) =>
        mapAdminSeller(
          row,
          owners.get(row.user_id),
          notesBySeller.get(row.id) ?? [],
        ),
      ),
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load admin sellers.", error);
    return { data: [], error: ADMIN_DATA_ERROR };
  }
}

export async function getAdminShopDetail(shopId: string): Promise<{
  data: AdminShopDetail | null;
  error: string | null;
}> {
  if (!getPublicSupabaseConfig())
    return { data: null, error: "Marketplace services are not connected yet." };
  if (!UUID_PATTERN.test(shopId)) return { data: null, error: null };

  try {
    const supabase = await createClient();
    const { data: shopRows, error: shopError } = await supabase
      .from("shops")
      .select(ADMIN_SHOP_COLUMNS)
      .eq("id", shopId)
      .limit(1)
      .returns<AdminShopRow[]>();

    if (shopError) {
      console.error("Unable to load admin shop detail.", shopError);
      return { data: null, error: ADMIN_DATA_ERROR };
    }

    const shopRow = shopRows?.[0];
    if (!shopRow) return { data: null, error: null };

    const [notesResult, auditResult] = await Promise.all([
      supabase
        .from("shop_review_notes")
        .select("id, shop_id, status, note, created_by, created_at")
        .eq("shop_id", shopId)
        .order("created_at", { ascending: false })
        .limit(50)
        .returns<ShopReviewNoteRow[]>(),
      supabase
        .from("audit_logs")
        .select(AUDIT_COLUMNS)
        .eq("entity_type", "shop")
        .eq("entity_id", shopId)
        .order("created_at", { ascending: false })
        .limit(30)
        .returns<AuditRow[]>(),
    ]);

    if (notesResult.error || auditResult.error) {
      console.error(
        "Unable to load admin shop history.",
        notesResult.error,
        auditResult.error,
      );
      return { data: null, error: ADMIN_DATA_ERROR };
    }

    const noteRows = notesResult.data ?? [];
    const auditRows = auditResult.data ?? [];
    const profiles = await loadProfileMap([
      shopRow.owner_id,
      ...noteRows.map((note) => note.created_by ?? ""),
      ...auditRows.map((entry) => entry.actor_id ?? ""),
    ]);

    const notes: ShopReviewNote[] = noteRows.map((row) => ({
      id: row.id,
      shopId: row.shop_id,
      status: row.status,
      note: row.note,
      createdBy: row.created_by,
      createdByName: row.created_by
        ? (profiles.get(row.created_by)?.full_name ?? "Administrator")
        : null,
      createdAt: row.created_at,
    }));

    const audit: AuditEntry[] = auditRows.map((row) => ({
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
      data: {
        shop: mapAdminShop(shopRow, profiles.get(shopRow.owner_id)),
        notes,
        audit,
      },
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load admin shop detail.", error);
    return { data: null, error: ADMIN_DATA_ERROR };
  }
}

export async function getAdminSellerDetail(sellerId: string): Promise<{
  data: AdminSellerDetail | null;
  error: string | null;
}> {
  if (!getPublicSupabaseConfig())
    return { data: null, error: "Marketplace services are not connected yet." };
  if (!UUID_PATTERN.test(sellerId)) return { data: null, error: null };

  try {
    const supabase = await createClient();
    const { data: sellerRows, error: sellerError } = await supabase
      .from("seller_profiles")
      .select(ADMIN_SELLER_COLUMNS)
      .eq("id", sellerId)
      .limit(1)
      .returns<AdminSellerRow[]>();

    if (sellerError) {
      console.error("Unable to load admin seller detail.", sellerError);
      return { data: null, error: ADMIN_DATA_ERROR };
    }

    const sellerRow = sellerRows?.[0];
    if (!sellerRow) return { data: null, error: null };

    const [notesResult, auditResult] = await Promise.all([
      supabase
        .from("seller_review_notes")
        .select("id, seller_profile_id, status, note, created_by, created_at")
        .eq("seller_profile_id", sellerId)
        .order("created_at", { ascending: false })
        .limit(50)
        .returns<SellerReviewNoteRow[]>(),
      supabase
        .from("audit_logs")
        .select(AUDIT_COLUMNS)
        .eq("entity_type", "seller_profile")
        .eq("entity_id", sellerId)
        .order("created_at", { ascending: false })
        .limit(30)
        .returns<AuditRow[]>(),
    ]);

    if (notesResult.error || auditResult.error) {
      console.error(
        "Unable to load admin seller history.",
        notesResult.error,
        auditResult.error,
      );
      return { data: null, error: ADMIN_DATA_ERROR };
    }

    const noteRows = notesResult.data ?? [];
    const auditRows = auditResult.data ?? [];
    const profiles = await loadProfileMap([
      sellerRow.user_id,
      ...noteRows.map((note) => note.created_by ?? ""),
      ...auditRows.map((entry) => entry.actor_id ?? ""),
    ]);

    const notes: SellerReviewNote[] = noteRows.map((row) => ({
      id: row.id,
      status: row.status,
      note: row.note,
      createdBy: row.created_by,
      createdByName: row.created_by
        ? (profiles.get(row.created_by)?.full_name ?? "Administrator")
        : null,
      createdAt: row.created_at,
    }));

    const audit: AuditEntry[] = auditRows.map((row) => ({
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

    const owner = profiles.get(sellerRow.user_id);

    return {
      data: {
        seller: mapAdminSeller(sellerRow, owner, notes),
        ownerProfilePhone: owner?.phone ?? null,
        notes,
        audit,
      },
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load admin seller detail.", error);
    return { data: null, error: ADMIN_DATA_ERROR };
  }
}

export async function getAdminAuditLogs(options?: {
  entityType?: string | null;
  search?: string | null;
  actionPrefix?: string | null;
  limit?: number;
}): Promise<{
  data: Array<AuditEntry & { entityType: string; entityId: string | null }>;
  error: string | null;
}> {
  if (!getPublicSupabaseConfig())
    return { data: [], error: "Marketplace services are not connected yet." };

  try {
    const supabase = await createClient();
    const limit = Math.min(200, Math.max(1, options?.limit ?? 100));
    let query = supabase
      .from("audit_logs")
      .select(
        "id, actor_id, action, entity_type, entity_id, metadata, created_at, correlation_id, reason, previous_state, new_state",
      )
      .order("created_at", { ascending: false })
      .limit(limit);

    if (options?.entityType) {
      query = query.eq("entity_type", options.entityType);
    }

    if (options?.actionPrefix) {
      query = query.ilike(
        "action",
        `${sanitizeSearchTerm(options.actionPrefix)}%`,
      );
    }

    const term = sanitizeSearchTerm(options?.search);
    if (term) {
      query = query.or(
        `action.ilike.%${term}%,reason.ilike.%${term}%,entity_type.ilike.%${term}%`,
      );
    }

    const { data, error } =
      await query.returns<
        Array<AuditRow & { entity_type: string; entity_id: string | null }>
      >();

    if (error || !data) {
      console.error("Unable to load audit logs.", error);
      return { data: [], error: ADMIN_DATA_ERROR };
    }

    const profiles = await loadProfileMap(
      data.map((row) => row.actor_id ?? ""),
    );

    return {
      data: data.map((row) => ({
        id: row.id,
        action: row.action,
        entityType: row.entity_type,
        entityId: row.entity_id,
        metadata: row.metadata ?? {},
        createdAt: row.created_at,
        actorName: row.actor_id
          ? (profiles.get(row.actor_id)?.full_name ?? "Administrator")
          : null,
        correlationId: row.correlation_id ?? undefined,
        reason: row.reason,
        previousState: row.previous_state,
        newState: row.new_state,
      })),
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load audit logs.", error);
    return { data: [], error: ADMIN_DATA_ERROR };
  }
}

export interface AdminAccountSummary {
  userId: string;
  fullName: string;
  email: string;
  roles: string[];
  grantedAt: string;
}

export async function getAdminAdministrators(): Promise<{
  data: AdminAccountSummary[];
  error: string | null;
}> {
  if (!getPublicSupabaseConfig())
    return { data: [], error: "Marketplace services are not connected yet." };

  try {
    const supabase = await createClient();
    const { data: adminRows, error } = await supabase
      .from("user_roles")
      .select("user_id, created_at")
      .eq("role", "admin")
      .order("created_at", { ascending: true })
      .returns<Array<{ user_id: string; created_at: string }>>();

    if (error || !adminRows) {
      console.error("Unable to load administrator accounts.", error);
      return { data: [], error: ADMIN_DATA_ERROR };
    }

    const userIds = adminRows.map((row) => row.user_id);
    if (userIds.length === 0) return { data: [], error: null };

    const [profiles, allRolesResult] = await Promise.all([
      loadProfileMap(userIds),
      supabase
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", userIds)
        .returns<Array<{ user_id: string; role: string }>>(),
    ]);

    const rolesByUser = new Map<string, string[]>();
    for (const row of allRolesResult.data ?? []) {
      const list = rolesByUser.get(row.user_id) ?? [];
      list.push(row.role);
      rolesByUser.set(row.user_id, list);
    }

    return {
      data: adminRows.map((row) => {
        const profile = profiles.get(row.user_id);
        return {
          userId: row.user_id,
          fullName: profile?.full_name ?? "Administrator",
          email: profile?.email ?? "—",
          roles: rolesByUser.get(row.user_id) ?? ["admin"],
          grantedAt: row.created_at,
        };
      }),
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load administrator accounts.", error);
    return { data: [], error: ADMIN_DATA_ERROR };
  }
}

export async function getAdminRoleCounts(): Promise<{
  data: {
    customer: number;
    seller: number;
    admin: number;
    multiRoleUsers: number;
  } | null;
  error: string | null;
}> {
  if (!getPublicSupabaseConfig())
    return { data: null, error: "Marketplace services are not connected yet." };

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("user_roles")
      .select("user_id, role")
      .returns<Array<{ user_id: string; role: string }>>();

    if (error || !data) {
      console.error("Unable to load role counts.", error);
      return { data: null, error: ADMIN_DATA_ERROR };
    }

    const byUser = new Map<string, number>();
    let customer = 0;
    let seller = 0;
    let admin = 0;

    for (const row of data) {
      byUser.set(row.user_id, (byUser.get(row.user_id) ?? 0) + 1);
      if (row.role === "customer") customer += 1;
      if (row.role === "seller") seller += 1;
      if (row.role === "admin") admin += 1;
    }

    let multiRoleUsers = 0;
    for (const count of byUser.values()) {
      if (count > 1) multiRoleUsers += 1;
    }

    return { data: { customer, seller, admin, multiRoleUsers }, error: null };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load role counts.", error);
    return { data: null, error: ADMIN_DATA_ERROR };
  }
}

export async function getAdminShopBreakdown(): Promise<{
  byCategory: Record<string, number>;
  byTheme: Record<string, number>;
  error: string | null;
}> {
  if (!getPublicSupabaseConfig()) {
    return {
      byCategory: {},
      byTheme: {},
      error: "Marketplace services are not connected yet.",
    };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("shops")
      .select("category, brand_color")
      .returns<Array<{ category: string | null; brand_color: string }>>();

    if (error || !data) {
      console.error("Unable to load shop breakdown.", error);
      return { byCategory: {}, byTheme: {}, error: ADMIN_DATA_ERROR };
    }

    const byCategory: Record<string, number> = {};
    const byTheme: Record<string, number> = {};
    for (const row of data) {
      if (row.category)
        byCategory[row.category] = (byCategory[row.category] ?? 0) + 1;
      if (row.brand_color)
        byTheme[row.brand_color] = (byTheme[row.brand_color] ?? 0) + 1;
    }

    return { byCategory, byTheme, error: null };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load shop breakdown.", error);
    return { byCategory: {}, byTheme: {}, error: ADMIN_DATA_ERROR };
  }
}

export interface AdminCustomer {
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  roles: string[];
  createdAt: string;
}

export async function getAdminCustomers(search?: string | null): Promise<{
  data: AdminCustomer[];
  error: string | null;
}> {
  if (!getPublicSupabaseConfig())
    return { data: [], error: "Marketplace services are not connected yet." };

  try {
    const supabase = await createClient();
    let query = supabase
      .from("profiles")
      .select("id, full_name, email, phone, created_at")
      .order("created_at", { ascending: false })
      .limit(200);

    const term = sanitizeSearchTerm(search);
    if (term) {
      query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
    }

    const { data: profiles, error } =
      await query.returns<
        Array<{
          id: string;
          full_name: string;
          email: string;
          phone: string | null;
          created_at: string;
        }>
      >();

    if (error || !profiles) {
      console.error("Unable to load admin customers.", error);
      return { data: [], error: ADMIN_DATA_ERROR };
    }

    const userIds = profiles.map((p) => p.id);
    const { data: roleRows } = await supabase
      .from("user_roles")
      .select("user_id, role")
      .in("user_id", userIds)
      .returns<Array<{ user_id: string; role: string }>>();

    const rolesByUser = new Map<string, string[]>();
    for (const row of roleRows ?? []) {
      const list = rolesByUser.get(row.user_id) ?? [];
      list.push(row.role);
      rolesByUser.set(row.user_id, list);
    }

    return {
      data: profiles.map((p) => ({
        userId: p.id,
        fullName: p.full_name,
        email: p.email,
        phone: p.phone,
        roles: rolesByUser.get(p.id) ?? [],
        createdAt: p.created_at,
      })),
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load admin customers.", error);
    return { data: [], error: ADMIN_DATA_ERROR };
  }
}

export interface AdminBusinessMetrics {
  totalUsers: number;
  activeSellers: number;
  approvedShops: number;
  activeShops: number;
  totalOrders: number;
  pendingOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  unpaidOrders: number;
  deliveredSalesRwf: number;
  totalOrdersRwf: number;
  shopVisits: number;
  productViews: number;
  publishedProducts: number;
  activeSubscriptions: number;
  commissionsPendingRwf: number;
  commissionsReversedRwf: number;
  error: string | null;
}

export async function getAdminBusinessMetrics(
  options: {
    currency?: string;
    since?: string | null;
    until?: string | null;
  } = {},
): Promise<AdminBusinessMetrics> {
  const empty: AdminBusinessMetrics = {
    totalUsers: 0,
    activeSellers: 0,
    approvedShops: 0,
    activeShops: 0,
    totalOrders: 0,
    pendingOrders: 0,
    deliveredOrders: 0,
    cancelledOrders: 0,
    unpaidOrders: 0,
    deliveredSalesRwf: 0,
    totalOrdersRwf: 0,
    shopVisits: 0,
    productViews: 0,
    publishedProducts: 0,
    activeSubscriptions: 0,
    commissionsPendingRwf: 0,
    commissionsReversedRwf: 0,
    error: null,
  };

  if (!getPublicSupabaseConfig())
    return { ...empty, error: "Marketplace services are not connected yet." };

  try {
    const supabase = await createClient();

    const sinceDate = options.since ? new Date(options.since) : null;
    const untilDate = options.until ? new Date(options.until) : null;
    const sinceIso =
      sinceDate && !Number.isNaN(sinceDate.getTime())
        ? sinceDate.toISOString()
        : null;
    const untilIso =
      untilDate && !Number.isNaN(untilDate.getTime())
        ? untilDate.toISOString()
        : null;

    function applyDateRange<
      T extends {
        gte: (c: string, v: string) => T;
        lte: (c: string, v: string) => T;
      },
    >(query: T): T {
      let next = query;
      if (sinceIso) next = next.gte("created_at", sinceIso);
      if (untilIso) next = next.lte("created_at", untilIso);
      return next;
    }

    const [
      totalUsersRes,
      activeSellersRes,
      approvedShopsRes,
      activeShopsRes,
      totalOrdersRes,
      pendingOrdersRes,
      deliveredOrdersRes,
      cancelledOrdersRes,
      unpaidOrdersRes,
      deliveredRowsRes,
      allRowsRes,
      visitsRes,
      viewsRes,
      publishedProductsRes,
      activeSubsRes,
      commissionsRes,
    ] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase
        .from("seller_profiles")
        .select("id", { count: "exact", head: true })
        .eq("seller_status", "approved"),
      supabase
        .from("shops")
        .select("id", { count: "exact", head: true })
        .eq("status", "approved"),
      supabase
        .from("shops")
        .select("id", { count: "exact", head: true })
        .eq("status", "active"),
      applyDateRange(
        supabase.from("orders").select("id", { count: "exact", head: true }),
      ),
      applyDateRange(
        supabase.from("orders").select("id", { count: "exact", head: true }),
      ).eq("status", "pending"),
      applyDateRange(
        supabase.from("orders").select("id", { count: "exact", head: true }),
      ).eq("status", "delivered"),
      applyDateRange(
        supabase.from("orders").select("id", { count: "exact", head: true }),
      ).eq("status", "cancelled"),
      applyDateRange(
        supabase.from("orders").select("id", { count: "exact", head: true }),
      ).eq("payment_status", "unpaid"),
      applyDateRange(
        supabase
          .from("orders")
          .select("total_rwf")
          .eq("currency", options.currency ?? "RWF"),
      ).eq("status", "delivered"),
      applyDateRange(
        supabase
          .from("orders")
          .select("total_rwf")
          .eq("currency", options.currency ?? "RWF"),
      ),
      applyDateRange(
        supabase
          .from("shop_visits")
          .select("id", { count: "exact", head: true }),
      ),
      applyDateRange(
        supabase
          .from("product_views")
          .select("id", { count: "exact", head: true }),
      ),
      supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("status", "published"),
      supabase
        .from("seller_subscriptions")
        .select("id", { count: "exact", head: true })
        .eq("status", "active"),
      applyDateRange(
        supabase
          .from("commission_records")
          .select("status, commission_amount_rwf")
          .eq("currency", options.currency ?? "RWF"),
      ),
    ]);

    const deliveredSalesRwf = (deliveredRowsRes.data ?? []).reduce(
      (sum, r) => sum + ((r.total_rwf as number) ?? 0),
      0,
    );
    const totalOrdersRwf = (allRowsRes.data ?? []).reduce(
      (sum, r) => sum + ((r.total_rwf as number) ?? 0),
      0,
    );

    let commissionsPendingRwf = 0;
    let commissionsReversedRwf = 0;
    for (const row of commissionsRes.data ?? []) {
      if (row.status === "reversed")
        commissionsReversedRwf += (row.commission_amount_rwf as number) ?? 0;
      else commissionsPendingRwf += (row.commission_amount_rwf as number) ?? 0;
    }

    return {
      totalUsers: totalUsersRes.count ?? 0,
      activeSellers: activeSellersRes.count ?? 0,
      approvedShops: approvedShopsRes.count ?? 0,
      activeShops: activeShopsRes.count ?? 0,
      totalOrders: totalOrdersRes.count ?? 0,
      pendingOrders: pendingOrdersRes.count ?? 0,
      deliveredOrders: deliveredOrdersRes.count ?? 0,
      cancelledOrders: cancelledOrdersRes.count ?? 0,
      unpaidOrders: unpaidOrdersRes.count ?? 0,
      deliveredSalesRwf,
      totalOrdersRwf,
      shopVisits: visitsRes.count ?? 0,
      productViews: viewsRes.count ?? 0,
      publishedProducts: publishedProductsRes.count ?? 0,
      activeSubscriptions: activeSubsRes.count ?? 0,
      commissionsPendingRwf,
      commissionsReversedRwf,
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load business metrics.", error);
    return { ...empty, error: ADMIN_DATA_ERROR };
  }
}

export interface AdminCustomerDetail {
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  bio: string | null;
  avatarUrl: string | null;
  roles: string[];
  createdAt: string;
  sellerStatus: string | null;
  shopCount: number;
}

export async function getAdminCustomerDetail(userId: string): Promise<{
  data: AdminCustomerDetail | null;
  error: string | null;
}> {
  if (!getPublicSupabaseConfig())
    return { data: null, error: "Marketplace services are not connected yet." };
  if (!UUID_PATTERN.test(userId)) return { data: null, error: null };

  try {
    const supabase = await createClient();

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, email, phone, bio, avatar_url, created_at")
      .eq("id", userId)
      .maybeSingle()
      .returns<{
        id: string;
        full_name: string;
        email: string;
        phone: string | null;
        bio: string | null;
        avatar_url: string | null;
        created_at: string;
      }>();

    if (profileError) {
      console.error("Unable to load customer profile.", profileError);
      return { data: null, error: ADMIN_DATA_ERROR };
    }
    if (!profile) return { data: null, error: null };

    const [{ data: roleRows }, { data: sellerRow }, { count: shopCount }] =
      await Promise.all([
        supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", userId)
          .returns<Array<{ role: string }>>(),
        supabase
          .from("seller_profiles")
          .select("seller_status")
          .eq("user_id", userId)
          .maybeSingle()
          .returns<{ seller_status: string }>(),
        supabase
          .from("shops")
          .select("id", { count: "exact", head: true })
          .eq("owner_id", userId),
      ]);

    return {
      data: {
        userId: profile.id,
        fullName: profile.full_name,
        email: profile.email,
        phone: profile.phone,
        bio: profile.bio,
        avatarUrl: profile.avatar_url,
        roles: (roleRows ?? []).map((r) => r.role),
        createdAt: profile.created_at,
        sellerStatus: sellerRow?.seller_status ?? null,
        shopCount: shopCount ?? 0,
      },
      error: null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load customer detail.", error);
    return { data: null, error: ADMIN_DATA_ERROR };
  }
}

export { PUBLIC_SHOP_STATUSES };
