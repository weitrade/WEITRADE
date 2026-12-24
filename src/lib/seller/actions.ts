"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getAuthContext, type AuthContext } from "@/lib/auth/session";
import type {
  SellerApplicationFormState,
  SlugCheckResult,
  UploadShopAssetResult,
} from "@/lib/forms/state";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { BrandColor, SellerStatus } from "@/types/domain";
import { toFieldErrors } from "@/lib/validation/auth";
import {
  MAX_SHOP_IMAGE_BYTES,
  validateShopImage,
} from "@/lib/validation/image";
import { getShopSlugError } from "@/lib/validation/shop";
import {
  SELLER_ASSET_URL_PATTERN,
  sellerApplicationSchema,
  sellerDraftSchema,
  sellerValuesFromFormData,
  type SellerApplicationFieldName,
} from "@/lib/validation/seller";

const NOT_CONNECTED_MESSAGE =
  "Seller onboarding is not available right now. Please try again shortly.";

const SESSION_EXPIRED_MESSAGE =
  "Your session has expired. Sign in again to manage your seller application.";

const SLUG_TAKEN_MESSAGE = "That shop address is already taken. Try another.";

const EDITABLE_FOR_DRAFT: readonly SellerStatus[] = [
  "draft",
  "pending",
  "rejected",
  "changes_requested",
];

const EDITABLE_FOR_SUBMIT: readonly SellerStatus[] = [
  "draft",
  "rejected",
  "changes_requested",
];

function revalidateSellerPaths() {
  revalidatePath("/seller/onboarding");
  revalidatePath("/seller/dashboard");
  revalidatePath("/seller/settings");
  revalidatePath("/seller/shops");
  revalidatePath("/admin/sellers");
  revalidatePath("/admin/dashboard");
  revalidatePath("/");
}

function translateSellerError(error: {
  code?: string;
  message?: string;
}): string {
  const message = error.message?.toLowerCase() ?? "";

  if (
    error.code === "23505" ||
    message.includes("seller_profiles_user_id_key")
  ) {
    return "You already have a seller application on file. Refresh the page to see it.";
  }

  if (
    error.code === "23505" ||
    message.includes("seller_profiles_shop_slug_key")
  ) {
    return SLUG_TAKEN_MESSAGE;
  }

  if (
    error.code === "42501" ||
    message.includes("permission denied") ||
    message.includes("row-level security")
  ) {
    return "Your account is not allowed to change this seller application right now.";
  }

  if (message.includes("check constraint") || error.code === "23514") {
    return "Some details did not pass our checks. Review the highlighted fields and try again.";
  }

  return "We could not save your seller application right now. Try again shortly.";
}

interface ExistingSellerRow {
  id: string;
  seller_status: SellerStatus;
  owner_full_name: string | null;
  business_name: string;
  business_email: string;
  shop_slug: string | null;
  profile_image_url: string | null;
  terms_accepted_at: string | null;
}

interface SellerPayload {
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
  preferred_currency: string;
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
  current_step: number;
}

type DraftData = ReturnType<typeof sellerDraftSchema.parse>;

function fallbackName(auth: AuthContext): string {
  const fromProfile = auth.profile?.fullName?.trim();
  if (fromProfile && fromProfile.length >= 2) return fromProfile.slice(0, 120);
  const fromMeta =
    typeof auth.user.user_metadata?.full_name === "string"
      ? auth.user.user_metadata.full_name.trim()
      : "";
  if (fromMeta.length >= 2) return fromMeta.slice(0, 120);
  const local = auth.user.email?.split("@")[0]?.trim() ?? "";
  return local.length >= 2 ? local.slice(0, 120) : "Weitrade applicant";
}

function fallbackEmail(auth: AuthContext): string {
  return (auth.user.email ?? auth.profile?.email ?? "").toLowerCase();
}

function buildPayload(options: {
  auth: AuthContext;
  data: DraftData;
  existing: ExistingSellerRow | null;
  acceptedTermsNow: boolean;
  currentStep: number;
}): SellerPayload {
  const { auth, data, existing, acceptedTermsNow, currentStep } = options;

  return {
    owner_full_name: data.ownerFullName ?? existing?.owner_full_name ?? null,
    profile_image_url: data.profileImageUrl,
    business_name:
      data.businessName ?? existing?.business_name ?? fallbackName(auth),
    business_category: data.businessCategory,
    business_description: data.businessDescription,
    business_email:
      data.businessEmail ?? existing?.business_email ?? fallbackEmail(auth),
    business_phone: data.businessPhone,
    business_type: data.businessType,
    website_url: data.websiteUrl,
    registration_info: data.registrationInfo,
    operating_status: data.operatingStatus,
    business_address: data.businessAddress,
    address_description: data.addressDescription,
    province: data.province,
    district: data.district,
    sector: data.sector,
    city: data.city,
    country: data.country,
    preferred_currency: data.preferredCurrency,
    latitude: data.latitude,
    longitude: data.longitude,
    shop_name: data.shopName,
    shop_slug: data.shopSlug,
    shop_description: data.shopDescription,
    shop_logo_url: data.shopLogoUrl,
    shop_cover_url: data.shopCoverUrl,
    shop_brand_color: data.shopBrandColor,
    shop_contact_email: data.shopContactEmail,
    shop_contact_phone: data.shopContactPhone,
    shop_opening_hours: data.shopOpeningHours,
    terms_accepted_at: acceptedTermsNow
      ? new Date().toISOString()
      : data.termsAccepted
        ? (existing?.terms_accepted_at ?? new Date().toISOString())
        : (existing?.terms_accepted_at ?? null),
    current_step: currentStep,
  };
}

function resolveStep(formData: FormData): number {
  const raw = Number(formData.get("currentStep") ?? 1);
  return Number.isFinite(raw) ? Math.min(5, Math.max(1, Math.trunc(raw))) : 1;
}

/**
 * Create or update the signed-in user's own seller application with the
 * session-scoped Supabase client. Status, roles and review fields are never
 * written here: status changes go through submit_seller_application, while
 * grants, RLS and triggers keep the column protected.
 *
 * Intent:
 *   - "draft": save progress without entering the review queue
 *   - "submit" / "resubmit": validate the full application and submit for review
 */
export async function saveSellerApplicationAction(
  _previousState: SellerApplicationFormState,
  formData: FormData,
): Promise<SellerApplicationFormState> {
  const intent = formData.get("intent");
  const wantsSubmit = intent === "submit" || intent === "resubmit";
  const rawValues = sellerValuesFromFormData(formData);
  const schema = wantsSubmit ? sellerApplicationSchema : sellerDraftSchema;
  const parsed = schema.safeParse(rawValues);

  if (!parsed.success) {
    return {
      status: "error",
      message: wantsSubmit
        ? "Complete the highlighted fields before submitting your application."
        : "Check the highlighted fields and try again.",
      fieldErrors: toFieldErrors<SellerApplicationFieldName>(parsed.error),
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONNECTED_MESSAGE };
  }

  const auth = await getAuthContext();

  if (!auth) {
    return { status: "error", message: SESSION_EXPIRED_MESSAGE };
  }

  const data = parsed.data as DraftData;
  const currentStep = resolveStep(formData);

  if (data.shopSlug) {
    const slugFormatError = getShopSlugError(data.shopSlug);
    if (slugFormatError) {
      return {
        status: "error",
        message: slugFormatError,
        fieldErrors: { shopSlug: slugFormatError },
      };
    }
  }

  let existing: ExistingSellerRow | null = null;
  let resultStatus: "draft" | "submitted" | "resubmitted" = "draft";

  try {
    const supabase = await createClient();
    const { data: existingRows, error: existingError } = await supabase
      .from("seller_profiles")
      .select(
        "id, seller_status, owner_full_name, business_name, business_email, shop_slug, profile_image_url, terms_accepted_at",
      )
      .eq("user_id", auth.user.id)
      .limit(1)
      .returns<ExistingSellerRow[]>();

    if (existingError) {
      console.error("Unable to check the seller application.", existingError);
      return {
        status: "error",
        message:
          "We could not load your seller application right now. Try again shortly.",
      };
    }

    existing = existingRows?.[0] ?? null;
    const statusBefore = existing?.seller_status ?? "draft";

    if (existing?.seller_status === "suspended") {
      return {
        status: "error",
        message:
          "Your seller account is suspended, so its details cannot be edited. Contact the marketplace team if you need help.",
      };
    }

    if (
      wantsSubmit &&
      existing &&
      !EDITABLE_FOR_SUBMIT.includes(existing.seller_status)
    ) {
      return {
        status: "error",
        message:
          existing.seller_status === "approved"
            ? "Your seller application is already approved. Open your seller workspace instead."
            : existing.seller_status === "pending"
              ? "Your application is already waiting for review. You can follow its status on this page."
              : "This application cannot be submitted in its current state.",
      };
    }

    if (
      !wantsSubmit &&
      existing &&
      !EDITABLE_FOR_DRAFT.includes(existing.seller_status)
    ) {
      return {
        status: "error",
        message:
          existing.seller_status === "approved"
            ? "Your seller application is already approved, so draft changes are not available here."
            : "This application cannot be saved as a draft in its current state.",
      };
    }

    // Reserve/check the proposed shop slug against shops and other applications.
    if (data.shopSlug && data.shopSlug !== existing?.shop_slug) {
      const { data: slugAvailable, error: slugError } = await supabase.rpc(
        "shop_slug_available",
        { p_slug: data.shopSlug, p_exclude_shop_id: null },
      );

      if (slugError) {
        console.error(
          "Unable to check application shop slug availability.",
          slugError,
        );
        return {
          status: "error",
          message:
            "We could not check that shop address right now. Try again shortly.",
        };
      }

      if (slugAvailable !== true) {
        return {
          status: "error",
          message: SLUG_TAKEN_MESSAGE,
          fieldErrors: { shopSlug: SLUG_TAKEN_MESSAGE },
        };
      }
    }

    const payload = buildPayload({
      auth,
      data,
      existing,
      acceptedTermsNow: wantsSubmit && Boolean(data.termsAccepted),
      currentStep,
    });

    let sellerProfileId: string;

    if (existing) {
      let { data: updatedRows, error: updateError } = await supabase
        .from("seller_profiles")
        .update(payload)
        .eq("id", existing.id)
        .eq("user_id", auth.user.id)
        .select("id")
        .returns<{ id: string }[]>();

      // If the preferred_currency column is missing from the DB, retry without it.
      if (
        updateError?.message?.includes("preferred_currency") &&
        updateError?.message?.includes("does not exist")
      ) {
        const payloadWithoutCurrency = Object.fromEntries(
          Object.entries(payload).filter(
            ([key]) => key !== "preferred_currency",
          ),
        );
        ({ data: updatedRows, error: updateError } = await supabase
          .from("seller_profiles")
          .update(payloadWithoutCurrency)
          .eq("id", existing.id)
          .eq("user_id", auth.user.id)
          .select("id")
          .returns<{ id: string }[]>());
      }

      if (updateError) {
        console.error("Unable to update the seller application.", updateError);
        return { status: "error", message: translateSellerError(updateError) };
      }

      if (!updatedRows || updatedRows.length === 0) {
        return {
          status: "error",
          message:
            "We could not save your seller application right now. Try again shortly.",
        };
      }

      sellerProfileId = updatedRows[0].id;
    } else {
      let insertedRows: { id: string }[] | null = null;
      let insertError: { message?: string; code?: string } | null = null;

      const firstInsert = await supabase
        .from("seller_profiles")
        .insert({ user_id: auth.user.id, ...payload })
        .select("id")
        .returns<{ id: string }[]>();

      insertedRows = firstInsert.data;
      insertError = firstInsert.error;

      // If the preferred_currency column is missing from the DB, retry without it.
      if (
        insertError?.message?.includes("preferred_currency") &&
        insertError?.message?.includes("does not exist")
      ) {
        const payloadWithoutCurrency = Object.fromEntries(
          Object.entries(payload).filter(
            ([key]) => key !== "preferred_currency",
          ),
        );
        const retryInsert = await supabase
          .from("seller_profiles")
          .insert({ user_id: auth.user.id, ...payloadWithoutCurrency })
          .select("id")
          .returns<{ id: string }[]>();
        insertedRows = retryInsert.data;
        insertError = retryInsert.error;
      }

      if (insertError) {
        console.error("Unable to create the seller application.", insertError);
        return { status: "error", message: translateSellerError(insertError) };
      }

      if (!insertedRows || insertedRows.length === 0) {
        return {
          status: "error",
          message:
            "We could not save your seller application right now. Try again shortly.",
        };
      }

      sellerProfileId = insertedRows[0].id;
    }

    if (wantsSubmit) {
      const { data: submitted, error: submitError } = await supabase.rpc(
        "submit_seller_application",
        { p_seller_profile_id: sellerProfileId },
      );

      if (submitError || !submitted) {
        console.error("Unable to submit the seller application.", submitError);
        return {
          status: "error",
          message:
            "Your details were saved, but the application could not be submitted. Refresh the page and try again.",
        };
      }

      if (
        existing &&
        (statusBefore === "rejected" || statusBefore === "changes_requested")
      ) {
        resultStatus = "resubmitted";
      } else {
        resultStatus = "submitted";
      }
    }
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    console.error("Unexpected seller application save failure.", error);
    return {
      status: "error",
      message:
        "We could not save your seller application right now. Try again shortly.",
    };
  }

  revalidateSellerPaths();

  if (resultStatus === "submitted") {
    redirect("/seller/onboarding?notice=submitted");
  }

  if (resultStatus === "resubmitted") {
    redirect("/seller/onboarding?notice=resubmitted");
  }

  return {
    status: "success",
    message:
      currentStep < 5
        ? `Draft saved. You can continue from step ${currentStep} whenever you are ready.`
        : "Draft saved. Review your details and submit when you are ready.",
  };
}

/**
 * Real-time shop address availability check for the onboarding form. Checks
 * both live shops and slugs reserved by other seller applications through the
 * database RPC; the signed-in applicant's own proposal stays available.
 */
export async function checkShopSlugAction(
  rawSlug: string,
  currentSlug?: string | null,
): Promise<SlugCheckResult> {
  const slug = String(rawSlug ?? "")
    .trim()
    .toLowerCase();
  const formatError = getShopSlugError(slug);
  if (formatError) return { status: "invalid", message: formatError };

  if (currentSlug && slug === String(currentSlug).trim().toLowerCase()) {
    return { status: "available", message: "This is your saved shop address." };
  }

  if (!getPublicSupabaseConfig()) {
    return {
      status: "error",
      message: "Availability checks are not available right now.",
    };
  }

  const auth = await getAuthContext();
  if (!auth) {
    return { status: "error", message: "Sign in again to check availability." };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("shop_slug_available", {
      p_slug: slug,
      p_exclude_shop_id: null,
    });

    if (error) {
      console.error("Unable to check shop slug availability.", error);
      return {
        status: "error",
        message:
          "We could not check that address right now. Try again shortly.",
      };
    }

    return data === true
      ? {
          status: "available",
          message: `weitrade.rw/shop/${slug} is available.`,
        }
      : {
          status: "taken",
          message: "That shop address is already taken. Try another.",
        };
  } catch (error) {
    console.error("Unexpected shop slug availability failure.", error);
    return {
      status: "error",
      message: "We could not check that address right now. Try again shortly.",
    };
  }
}

/**
 * Upload an onboarding image (profile photo, proposed shop logo or cover)
 * through the signed-in user's own session. Any authenticated applicant may
 * upload only into their own folder; bytes are verified by magic number, size
 * and declared type before storage.
 */
export async function uploadOnboardingImageAction(
  formData: FormData,
): Promise<UploadShopAssetResult> {
  const file = formData.get("file");
  const kindValue = formData.get("kind");
  const kind =
    kindValue === "profile" || kindValue === "cover" || kindValue === "logo"
      ? kindValue
      : "logo";

  if (!(file instanceof File)) {
    return { ok: false, error: "Choose an image file to upload." };
  }

  if (file.size > MAX_SHOP_IMAGE_BYTES) {
    return { ok: false, error: "Images must be 2.5 MB or smaller." };
  }

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return {
      ok: false,
      error: "We could not read that file. Choose it again.",
    };
  }

  const validation = validateShopImage({
    size: file.size,
    declaredType: file.type,
    bytes,
  });

  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  if (!getPublicSupabaseConfig()) {
    return {
      ok: false,
      error: "Image uploads are not available right now. Try again shortly.",
    };
  }

  const auth = await getAuthContext();
  if (!auth) {
    return { ok: false, error: SESSION_EXPIRED_MESSAGE };
  }

  try {
    const supabase = await createClient();
    const path = `${auth.user.id}/application-${kind}-${crypto.randomUUID()}.${validation.image.extension}`;

    const { error: uploadError } = await supabase.storage
      .from("shop-assets")
      .upload(path, bytes, {
        contentType: validation.image.mime,
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadError) {
      console.error("Unable to upload onboarding image.", uploadError);
      const message = uploadError.message?.toLowerCase() ?? "";

      if (message.includes("bucket not found")) {
        return {
          ok: false,
          error:
            "Image uploads are not available right now. Try again shortly.",
        };
      }

      if (
        message.includes("maximum allowed size") ||
        message.includes("too large")
      ) {
        return { ok: false, error: "Images must be 2.5 MB or smaller." };
      }

      if (message.includes("mime type") || message.includes("invalid")) {
        return {
          ok: false,
          error:
            "Upload a PNG, JPG or WebP image. Other file types are not accepted.",
        };
      }

      if (
        message.includes("row-level security") ||
        message.includes("not allowed") ||
        message.includes("unauthorized")
      ) {
        return {
          ok: false,
          error:
            "You do not have permission to upload images with this account.",
        };
      }

      return {
        ok: false,
        error: "We could not upload that image right now. Try again shortly.",
      };
    }

    const { data: publicUrlData } = supabase.storage
      .from("shop-assets")
      .getPublicUrl(path);
    const publicUrl = publicUrlData.publicUrl;

    if (!SELLER_ASSET_URL_PATTERN.test(publicUrl)) {
      console.error("Unexpected public URL for onboarding image.", publicUrl);
      return {
        ok: false,
        error:
          "The uploaded image address could not be verified. Try uploading again.",
      };
    }

    return { ok: true, url: publicUrl };
  } catch (error) {
    console.error("Unexpected onboarding image upload failure.", error);
    return {
      ok: false,
      error: "We could not upload that image right now. Try again shortly.",
    };
  }
}
