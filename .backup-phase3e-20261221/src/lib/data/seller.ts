import "server-only";

import { unstable_rethrow } from "next/navigation";

import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type {
  SellerApplication,
  SellerProfileRow,
  SellerReviewNote,
  SellerStatus,
} from "@/types/domain";

const SELLER_PROFILE_COLUMNS = [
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
  "reviewed_by",
  "created_at",
  "updated_at",
].join(", ");

interface SellerReviewNoteRow {
  id: string;
  status: SellerStatus;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

function mapApplication(
  row: SellerProfileRow,
  reviewNotes: SellerReviewNote[],
): SellerApplication {
  return {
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
}

/**
 * The signed-in user's own seller application/account. Always filtered by the
 * user's id, even for administrators who can read all applications under RLS.
 * Includes append-only moderation notes so reviewers' reasons are visible to
 * the applicant.
 */
export async function getMySellerApplication(userId: string): Promise<{
  data: SellerApplication | null;
  error: string | null;
}> {
  if (!getPublicSupabaseConfig()) {
    return { data: null, error: "Seller applications are not available right now." };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("seller_profiles")
      .select(SELLER_PROFILE_COLUMNS)
      .eq("user_id", userId)
      .limit(1)
      .returns<SellerProfileRow[]>();

    if (error) {
      console.error("Unable to load the seller application.", error);
      return {
        data: null,
        error: "We could not load your seller details right now.",
      };
    }

    const row = data?.[0];

    if (!row) return { data: null, error: null };

    const { data: noteRows, error: notesError } = await supabase
      .from("seller_review_notes")
      .select("id, status, note, created_by, created_at")
      .eq("seller_profile_id", row.id)
      .order("created_at", { ascending: false })
      .limit(20)
      .returns<SellerReviewNoteRow[]>();

    if (notesError) {
      console.error("Unable to load seller review notes.", notesError);
    }

    const reviewNotes: SellerReviewNote[] = (noteRows ?? []).map((note) => ({
      id: note.id,
      status: note.status,
      note: note.note,
      createdBy: note.created_by,
      createdByName: note.created_by ? "Weitrade review team" : null,
      createdAt: note.created_at,
    }));

    return { data: mapApplication(row, reviewNotes), error: null };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load the seller application.", error);
    return {
      data: null,
      error: "We could not load your seller details right now.",
    };
  }
}
