/**
 * Shared domain types for Weitrade PHASE 1 + PHASE 2.
 *
 * Row types mirror the PostgreSQL columns returned by Supabase. View types are
 * camelCase shapes used by pages and components.
 */
import type { MarketSettings } from "@/lib/shipping";
import type { BrandColor } from "@/config/shop-theme";

export type { BrandColor };

export const APP_ROLES = ["customer", "seller", "admin"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const SHOP_STATUSES = [
  "draft",
  "pending_review",
  "approved",
  "active",
  "rejected",
  "changes_requested",
  "suspended",
  "closed",
] as const;
export type ShopStatus = (typeof SHOP_STATUSES)[number];

export const SELLER_STATUSES = [
  "draft",
  "pending",
  "approved",
  "suspended",
  "rejected",
  "changes_requested",
] as const;
export type SellerStatus = (typeof SELLER_STATUSES)[number];

export const SELLER_BUSINESS_TYPES = [
  "sole_proprietor",
  "partnership",
  "limited_company",
  "cooperative",
  "informal",
] as const;
export type SellerBusinessType = (typeof SELLER_BUSINESS_TYPES)[number];

export const SELLER_OPERATING_STATUSES = [
  "starting",
  "operating",
  "seasonal",
] as const;
export type SellerOperatingStatus = (typeof SELLER_OPERATING_STATUSES)[number];

export const SHOP_MEMBER_ROLES = ["owner", "manager", "staff"] as const;
export type ShopMemberRole = (typeof SHOP_MEMBER_ROLES)[number];

export const PRODUCT_STATUSES = [
  "draft",
  "published",
  "archived",
  "suspended",
] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

/** Statuses that may appear in public product discovery and storefronts. */
export const PUBLIC_PRODUCT_STATUSES: readonly ProductStatus[] = ["published"];

/** Statuses that may appear in public discovery and at /shop/[slug]. */
export const PUBLIC_SHOP_STATUSES: readonly ShopStatus[] = [
  "approved",
  "active",
];

/** Statuses from which a seller may submit (or resubmit) a shop for review. */
export const SUBMITTABLE_SHOP_STATUSES: readonly ShopStatus[] = [
  "draft",
  "changes_requested",
  "rejected",
];

export interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  bio: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserRoleRow {
  id: string;
  user_id: string;
  role: AppRole;
  granted_by: string | null;
  created_at: string;
  updated_at: string;
}

/** A moderation decision recorded for a seller application. */
export interface SellerReviewNote {
  id: string;
  status: SellerStatus;
  note: string | null;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
}

export interface SellerProfileRow {
  preferred_currency?: string;
  id: string;
  user_id: string;
  business_name: string;
  business_email: string;
  business_phone: string | null;
  business_address: string | null;
  seller_status: SellerStatus;
  reviewed_at: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
  owner_full_name: string | null;
  business_category: string | null;
  business_description: string | null;
  district: string | null;
  city: string | null;
  country: string;
  latitude: number | null;
  longitude: number | null;
  website_url: string | null;
  profile_image_url: string | null;
  business_type: string | null;
  registration_info: string | null;
  operating_status: string | null;
  province: string | null;
  sector: string | null;
  address_description: string | null;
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
}

export interface SellerApplication {
  preferredCurrency?: string;
  id: string;
  ownerFullName: string | null;
  profileImageUrl: string | null;
  businessName: string;
  businessCategory: string | null;
  businessDescription: string | null;
  businessEmail: string;
  businessPhone: string | null;
  businessType: string | null;
  websiteUrl: string | null;
  registrationInfo: string | null;
  operatingStatus: string | null;
  businessAddress: string | null;
  addressDescription: string | null;
  province: string | null;
  district: string | null;
  sector: string | null;
  city: string | null;
  country: string;
  latitude: number | null;
  longitude: number | null;
  shopName: string | null;
  shopSlug: string | null;
  shopDescription: string | null;
  shopLogoUrl: string | null;
  shopCoverUrl: string | null;
  shopBrandColor: BrandColor;
  shopContactEmail: string | null;
  shopContactPhone: string | null;
  shopOpeningHours: string | null;
  termsAcceptedAt: string | null;
  submittedAt: string | null;
  currentStep: number;
  status: SellerStatus;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Append-only decisions, newest first. */
  reviewNotes: SellerReviewNote[];
}

export interface ShopRow {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string | null;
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
  created_at: string;
  updated_at: string;
  category: string | null;
  brand_color: BrandColor;
  opening_hours: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
}

/** Real shop data shown on the homepage. */
export interface PublicShopCard {
  currency?: string;
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  category: string | null;
  brandColor: BrandColor;
  city: string | null;
  district: string | null;
  country: string;
  status: Extract<ShopStatus, "approved" | "active">;
  updatedAt: string;
}

/** Real shop data shown at /shop/[slug]. */
export interface PublicShop {
  settings?: MarketSettings;
  currency?: string;
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  category: string | null;
  brandColor: BrandColor;
  fontFamily: string;
  openingHours: string | null;
  status: Extract<ShopStatus, "approved" | "active">;
  addressLine: string | null;
  city: string | null;
  district: string | null;
  country: string;
  latitude: number | null;
  longitude: number | null;
  contactEmail: string | null;
  contactPhone: string | null;
  contactWhatsapp: string | null;
  websiteUrl: string | null;
  updatedAt: string;
}

/** Full shop record visible to a seller workspace member. */
export interface ManagedShop {
  settings?: MarketSettings;
  currency?: string;
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string | null;
  category: string | null;
  brandColor: BrandColor;
  fontFamily: string;
  openingHours: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  status: ShopStatus;
  addressLine: string | null;
  city: string | null;
  district: string | null;
  country: string;
  latitude: number | null;
  longitude: number | null;
  contactEmail: string | null;
  contactPhone: string | null;
  contactWhatsapp: string | null;
  websiteUrl: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A moderation decision recorded for a shop. */
export interface ShopReviewNote {
  id: string;
  shopId: string;
  status: ShopStatus;
  note: string | null;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
}

export interface ManagedShopDetail {
  shop: ManagedShop;
  notes: ShopReviewNote[];
}

export interface PlatformShop extends ManagedShop {
  ownerName: string;
  ownerEmail: string;
}

export interface PlatformSeller extends SellerApplication {
  ownerName: string;
  ownerEmail: string;
}

export interface AuditEntry {
  id: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  actorName: string | null;
  correlationId?: string;
  reason?: string | null;
  previousState?: Record<string, unknown> | null;
  newState?: Record<string, unknown> | null;
}

export interface AdminShopDetail {
  shop: PlatformShop;
  notes: ShopReviewNote[];
  audit: AuditEntry[];
}

export interface AdminSellerDetail {
  seller: PlatformSeller;
  ownerProfilePhone: string | null;
  notes: SellerReviewNote[];
  audit: AuditEntry[];
}

export interface AdminOverview {
  counts: {
    profiles: number;
    users: number;
    customers: number;
    sellers: number;
    verifiedSellers: number;
    shops: number;
    approvedShops: number;
    pendingShops: number;
    activeShops: number;
    suspendedShops: number;
    pendingSellers: number;
    changesRequestedSellers: number;
    admins: number;
  };
  pendingShops: Array<{
    id: string;
    name: string;
    slug: string;
    status: ShopStatus;
    ownerName: string;
    updatedAt: string;
  }>;
  pendingSellers: Array<{
    id: string;
    businessName: string;
    status: SellerStatus;
    ownerName: string;
    createdAt: string;
  }>;
}

export interface AuditLogRow {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ProductRow {
  id: string;
  shop_id: string;
  created_by: string | null;
  name: string;
  description: string | null;
  category: string;
  currency: string;
  price_rwf: number;
  stock_quantity: number;
  sku: string | null;
  status: ProductStatus;
  published_at: string | null;
  archived_at: string | null;
  suspended_at: string | null;
  suspended_by: string | null;
  suspended_from_status: ProductStatus | null;
  suspension_reason: string | null;
  created_at: string;
  updated_at: string;
}

/** Metadata only. object_path lives in the private product-assets bucket. */
export interface ProductImageRow {
  id: string;
  product_id: string;
  uploaded_by: string | null;
  object_path: string;
  alt_text: string | null;
  position: number;
  created_at: string;
}

/** Serializable user summary passed from server layouts to client components. */
export interface WorkspaceUser {
  id: string;
  name: string;
  email: string;
  initials: string;
  roles: AppRole[];
}
