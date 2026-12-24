"use server";

import { currencies, minor } from "@/lib/markets";
import { z as marketZ } from "zod";
import { getEntitlements } from "@/lib/data/entitlements";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getAuthContext } from "@/lib/auth/session";
import type {
  ShopFormState,
  SlugCheckResult,
  UploadShopAssetResult,
} from "@/lib/forms/state";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { ShopStatus } from "@/types/domain";
import { toFieldErrors } from "@/lib/validation/auth";
import {
  SHOP_ASSET_URL_PATTERN,
  getShopSlugError,
  shopFormSchema,
  shopSubmissionSchema,
  shopValuesFromFormData,
  type ShopFieldName,
} from "@/lib/validation/shop";
import {
  MAX_SHOP_IMAGE_BYTES,
  validateShopImage,
} from "@/lib/validation/image";

const NOT_CONNECTED_MESSAGE =
  "Shop management is temporarily unavailable. Please try again shortly.";

const SESSION_EXPIRED_MESSAGE =
  "Your session has expired. Sign in again to manage your shops.";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Shops can only be edited or submitted while they are not under/live review. */
function marketSettings(form: FormData, code: string) {
  const fee = marketZ
    .string()
    .trim()
    .transform((v) => (v === "" ? null : (minor(v, code) ?? -1)))
    .pipe(marketZ.number().int().min(0).max(1000000000).nullable());
  return marketZ
    .object({
      domestic_fee: fee,
      international_fee: fee,
      international_enabled: marketZ.boolean(),
      store_layout: marketZ.enum(["classic", "compact", "gallery"]),
      announcement: marketZ.string().trim().max(120),
    })
    .safeParse({
      domestic_fee: form.get("domestic_fee") ?? "",
      international_fee: form.get("international_fee") ?? "",
      international_enabled: form.get("shippingMode") !== "local",
      store_layout: form.get("store_layout") ?? "classic",
      announcement: form.get("announcement") ?? "",
    });
}
const EDITABLE_SHOP_STATUSES: readonly ShopStatus[] = [
  "draft",
  "changes_requested",
  "rejected",
];

const SLUG_TAKEN_MESSAGE = "That shop address is already taken. Try another.";

function revalidateShopPaths(shop?: {
  id?: string;
  slug?: string | null;
  previousSlug?: string | null;
}) {
  revalidatePath("/seller/dashboard");
  revalidatePath("/seller/shops");
  if (shop?.id) {
    revalidatePath(`/seller/shops/${shop.id}/edit`);
    revalidatePath(`/seller/shops/${shop.id}/preview`);
  }
  revalidatePath("/admin/shops");
  if (shop?.id) revalidatePath(`/admin/shops/${shop.id}`);
  revalidatePath("/admin/dashboard");
  revalidatePath("/");
  if (shop?.slug) revalidatePath(`/shop/${shop.slug}`);
  if (shop?.previousSlug && shop.previousSlug !== shop.slug) {
    revalidatePath(`/shop/${shop.previousSlug}`);
  }
}

function translateShopWriteError(error: { code?: string; message?: string }): {
  message: string;
  fieldErrors?: Partial<Record<ShopFieldName, string>>;
} {
  const message = error.message?.toLowerCase() ?? "";

  if (error.code === "23505" || message.includes("shops_slug_key")) {
    return {
      message: SLUG_TAKEN_MESSAGE,
      fieldErrors: { slug: SLUG_TAKEN_MESSAGE },
    };
  }

  if (
    error.code === "42501" ||
    message.includes("permission denied") ||
    message.includes("row-level security")
  ) {
    return {
      message:
        "Your account is not allowed to save this shop right now. Only approved sellers can manage their own shops.",
    };
  }

  if (message.includes("check constraint") || error.code === "23514") {
    return {
      message:
        "Some shop details did not pass our checks. Review the highlighted fields and try again.",
    };
  }

  return {
    message: "We could not save your shop right now. Try again shortly.",
  };
}

function buildShopPayload(data: {
  name: string;
  slug: string;
  description: string | null;
  category: string | null;
  brandColor: string;
  fontFamily: string;
  openingHours: string | null;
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
  logoUrl: string | null;
  coverImageUrl: string | null;
}) {
  return {
    name: data.name,
    slug: data.slug,
    description: data.description,
    category: data.category,
    brand_color: data.brandColor,
    font_family: data.fontFamily,
    opening_hours: data.openingHours,
    address_line: data.addressLine,
    city: data.city,
    district: data.district,
    country: data.country,
    latitude: data.latitude,
    longitude: data.longitude,
    contact_email: data.contactEmail,
    contact_phone: data.contactPhone,
    contact_whatsapp: data.contactWhatsapp,
    website_url: data.websiteUrl,
    logo_url: data.logoUrl,
    cover_image_url: data.coverImageUrl,
  };
}

/**
 * Create a short-lived "Use my shop name" suggestion. Server-side still
 * validates every slug; this only feeds the client-side helper.
 */
export async function createShopAction(
  _previousState: ShopFormState,
  formData: FormData,
): Promise<ShopFormState> {
  const intent = formData.get("intent") === "submit" ? "submit" : "save";
  const schema = intent === "submit" ? shopSubmissionSchema : shopFormSchema;
  const parsed = schema.safeParse(shopValuesFromFormData(formData));

  if (!parsed.success) {
    return {
      status: "error",
      message:
        intent === "submit"
          ? "Complete the highlighted fields before submitting your shop for review."
          : "Check the highlighted fields and try again.",
      fieldErrors: toFieldErrors<ShopFieldName>(parsed.error),
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONNECTED_MESSAGE };
  }

  const auth = await getAuthContext();

  if (!auth) {
    return { status: "error", message: SESSION_EXPIRED_MESSAGE };
  }

  if (!auth.isSeller) {
    return {
      status: "error",
      message:
        "Only approved sellers can create a shop. Submit and get your seller application approved first.",
    };
  }

  const currency = marketZ
    .string()
    .refine((v) => currencies.includes(v))
    .safeParse(formData.get("currency") ?? "RWF");
  if (!currency.success)
    return { status: "error", message: "Select a supported currency." };
  const settings = marketSettings(formData, currency.data);
  if (!settings.success)
    return {
      status: "error",
      message: "Check shipping prices and display settings.",
    };
  const payload = { ...buildShopPayload(parsed.data), ...settings.data };
  let createdShop: { id: string; slug: string } | null = null;

  try {
    if (
      (payload.font_family !== "manrope" ||
        settings.data.store_layout !== "classic" ||
        settings.data.announcement) &&
      !(await getEntitlements(null))?.premium
    ) {
      return {
        status: "error",
        message:
          "Custom layouts, announcements and premium fonts require a premium plan.",
      };
    }
    const supabase = await createClient();

    const { data: slugAvailable, error: slugRpcError } = await supabase.rpc(
      "shop_slug_available",
      { p_slug: payload.slug, p_exclude_shop_id: null },
    );

    if (slugRpcError) {
      console.error("Unable to check shop slug availability.", slugRpcError);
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
        fieldErrors: { slug: SLUG_TAKEN_MESSAGE },
      };
    }

    const { data: insertedRows, error: insertError } = await supabase
      .from("shops")
      .insert({ owner_id: auth.user.id, currency: currency.data, ...payload })
      .select("id, slug")
      .returns<{ id: string; slug: string }[]>();

    if (insertError) {
      console.error("Unable to create the shop.", insertError);
      const translated = translateShopWriteError(insertError);
      return { status: "error", ...translated };
    }

    const row = insertedRows?.[0];

    if (!row) {
      return {
        status: "error",
        message: "We could not create your shop right now. Try again shortly.",
      };
    }

    createdShop = { id: row.id, slug: row.slug };

    if (intent === "submit") {
      const { error: submitError } = await supabase.rpc(
        "submit_shop_for_review",
        {
          p_shop_id: row.id,
        },
      );

      if (submitError) {
        console.error("Shop created but submission failed.", submitError);
        revalidateShopPaths({ id: createdShop.id, slug: createdShop.slug });
        redirect(`/seller/shops/${createdShop.id}/edit?notice=submit_failed`);
      }
    }
  } catch (error) {
    // redirect() throws NEXT_REDIRECT, which must be re-thrown untouched.
    if (error && typeof error === "object" && "digest" in error) throw error;
    console.error("Unexpected shop creation failure.", error);
    return {
      status: "error",
      message: "We could not create your shop right now. Try again shortly.",
    };
  }

  if (!createdShop) {
    return {
      status: "error",
      message: "We could not create your shop right now. Try again shortly.",
    };
  }

  revalidateShopPaths({ id: createdShop.id, slug: createdShop.slug });

  redirect(
    `/seller/shops/${createdShop.id}/edit?notice=${intent === "submit" ? "submitted" : "draft"}`,
  );
}

/**
 * Update an existing shop the signed-in seller owns or manages (verified
 * session + explicit membership check, on top of RLS). Only safe storefront
 * columns are sent; status changes always go through submit_shop_for_review.
 */
export async function updateShopAction(
  _previousState: ShopFormState,
  formData: FormData,
): Promise<ShopFormState> {
  const shopId = String(formData.get("shopId") ?? "");

  if (!UUID_PATTERN.test(shopId)) {
    return {
      status: "error",
      message: "We could not find this shop in your workspace.",
    };
  }

  const intent = formData.get("intent") === "submit" ? "submit" : "save";
  const schema = intent === "submit" ? shopSubmissionSchema : shopFormSchema;
  const parsed = schema.safeParse(shopValuesFromFormData(formData));

  if (!parsed.success) {
    return {
      status: "error",
      message:
        intent === "submit"
          ? "Complete the highlighted fields before submitting your shop for review."
          : "Check the highlighted fields and try again.",
      fieldErrors: toFieldErrors<ShopFieldName>(parsed.error),
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONNECTED_MESSAGE };
  }

  const auth = await getAuthContext();

  if (!auth) {
    return { status: "error", message: SESSION_EXPIRED_MESSAGE };
  }

  if (!auth.isSeller) {
    return {
      status: "error",
      message:
        "Only approved sellers can manage shops. Check your seller application status.",
    };
  }

  const payload = buildShopPayload(parsed.data);
  let currentShop: { id: string; slug: string; status: ShopStatus } | null =
    null;
  let nextSlug = payload.slug;

  try {
    const supabase = await createClient();

    const { data: shopRows, error: shopError } = await supabase
      .from("shops")
      .select("id, slug, currency,status, shop_members!inner(user_id)")
      .eq("id", shopId)
      .eq("shop_members.user_id", auth.user.id)
      .limit(1)
      .returns<
        { id: string; currency: string; slug: string; status: ShopStatus }[]
      >();

    if (shopError) {
      console.error("Unable to load the shop for update.", shopError);
      return {
        status: "error",
        message: "We could not load this shop right now. Try again shortly.",
      };
    }

    const shopRow = shopRows?.[0];

    if (!shopRow) {
      return {
        status: "error",
        message: "We could not find this shop in your workspace.",
      };
    }

    currentShop = shopRow;
    const settings = marketSettings(formData, shopRow.currency);
    if (!settings.success)
      return {
        status: "error",
        message: "Check shipping prices and display settings.",
      };
    Object.assign(payload, settings.data);
    if (
      (payload.font_family !== "manrope" ||
        settings.data.store_layout !== "classic" ||
        settings.data.announcement) &&
      !(await getEntitlements(shopId))?.premium
    ) {
      return {
        status: "error",
        message:
          "Custom layouts, announcements and premium fonts require a premium plan.",
      };
    }

    if (!EDITABLE_SHOP_STATUSES.includes(shopRow.status)) {
      return {
        status: "error",
        message:
          "This shop can only be edited while it is a draft, after changes are requested, or after rejection.",
      };
    }

    if (payload.slug !== shopRow.slug) {
      const { data: slugAvailable, error: slugRpcError } = await supabase.rpc(
        "shop_slug_available",
        { p_slug: payload.slug, p_exclude_shop_id: shopRow.id },
      );

      if (slugRpcError) {
        console.error("Unable to check shop slug availability.", slugRpcError);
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
          fieldErrors: { slug: SLUG_TAKEN_MESSAGE },
        };
      }
    }

    const { data: updatedRows, error: updateError } = await supabase
      .from("shops")
      .update(payload)
      .eq("id", shopRow.id)
      .select("id, slug, status")
      .returns<{ id: string; slug: string; status: ShopStatus }[]>();

    if (updateError) {
      console.error("Unable to update the shop.", updateError);
      const translated = translateShopWriteError(updateError);
      return { status: "error", ...translated };
    }

    const updatedRow = updatedRows?.[0];

    if (!updatedRow) {
      return {
        status: "error",
        message:
          "We could not save this shop right now. It may no longer be editable.",
      };
    }

    nextSlug = updatedRow.slug;

    if (intent === "submit") {
      const { data: submittedRows, error: submitError } = await supabase.rpc(
        "submit_shop_for_review",
        { p_shop_id: updatedRow.id },
      );

      if (submitError || !submittedRows) {
        console.error("Shop updated but submission failed.", submitError);
        revalidateShopPaths({
          id: updatedRow.id,
          slug: updatedRow.slug,
          previousSlug: currentShop.slug,
        });
        return {
          status: "error",
          message:
            "Your changes were saved, but the shop could not be submitted for review. Refresh the page and try again.",
        };
      }
    }
  } catch (error) {
    console.error("Unexpected shop update failure.", error);
    return {
      status: "error",
      message: "We could not save your shop right now. Try again shortly.",
    };
  }

  if (!currentShop) {
    return {
      status: "error",
      message: "We could not find this shop in your workspace.",
    };
  }

  revalidateShopPaths({
    id: currentShop.id,
    slug: nextSlug,
    previousSlug: currentShop.slug,
  });

  redirect(
    `/seller/shops/${currentShop.id}/edit?notice=${intent === "submit" ? "submitted" : "saved"}`,
  );
}

/**
 * Boolean-only slug check for the shop form. Uses the database helper so
 * availability is consistent with the unique constraint without exposing any
 * shop data.
 */
export async function checkShopSlugAvailabilityAction(
  slug: string,
  excludeShopId: string | null,
): Promise<SlugCheckResult> {
  const normalized = typeof slug === "string" ? slug.trim().toLowerCase() : "";
  const slugError = getShopSlugError(normalized);
  if (slugError) return { status: "invalid", message: slugError };

  const exclude =
    typeof excludeShopId === "string" && UUID_PATTERN.test(excludeShopId)
      ? excludeShopId
      : null;

  if (!getPublicSupabaseConfig()) {
    return {
      status: "error",
      message: "Availability checks are unavailable right now.",
    };
  }

  const auth = await getAuthContext();
  if (!auth) {
    return {
      status: "error",
      message: "Sign in to check shop address availability.",
    };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("shop_slug_available", {
      p_slug: normalized,
      p_exclude_shop_id: exclude,
    });

    if (error) {
      console.error("Unable to check shop slug availability.", error);
      return {
        status: "error",
        message: "We could not check availability right now.",
      };
    }

    if (data !== true) {
      return { status: "taken", message: SLUG_TAKEN_MESSAGE };
    }

    return { status: "available", message: "That shop address is available." };
  } catch (error) {
    console.error("Unexpected shop slug check failure.", error);
    return {
      status: "error",
      message: "We could not check availability right now.",
    };
  }
}

/**
 * Upload a shop logo or cover image through the signed-in user's session.
 * File bytes are validated by magic number, size and declared type before the
 * file is stored in the uploader's own folder in the `shop-assets` bucket.
 */
export async function uploadShopAssetAction(
  formData: FormData,
): Promise<UploadShopAssetResult> {
  const file = formData.get("file");
  const kind = formData.get("kind") === "cover" ? "cover" : "logo";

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
      error:
        "Image uploads are temporarily unavailable. Please try again shortly.",
    };
  }

  const auth = await getAuthContext();

  if (!auth) {
    return { ok: false, error: SESSION_EXPIRED_MESSAGE };
  }

  if (!auth.isSeller) {
    return {
      ok: false,
      error: "Only approved sellers can upload shop images.",
    };
  }

  try {
    const supabase = await createClient();
    const path = `${auth.user.id}/${kind}-${crypto.randomUUID()}.${validation.image.extension}`;

    const { error: uploadError } = await supabase.storage
      .from("shop-assets")
      .upload(path, bytes, {
        contentType: validation.image.mime,
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadError) {
      console.error("Unable to upload shop asset.", uploadError);
      const message = uploadError.message?.toLowerCase() ?? "";

      if (message.includes("bucket not found")) {
        return {
          ok: false,
          error:
            "Image uploads are temporarily unavailable. Please try again shortly.",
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
            "You do not have permission to upload shop images with this account.",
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

    if (!SHOP_ASSET_URL_PATTERN.test(publicUrl)) {
      console.error(
        "Unexpected public URL for uploaded shop asset.",
        publicUrl,
      );
      return {
        ok: false,
        error:
          "The uploaded image address could not be verified. Try uploading again.",
      };
    }

    return { ok: true, url: publicUrl };
  } catch (error) {
    console.error("Unexpected shop asset upload failure.", error);
    return {
      ok: false,
      error: "We could not upload that image right now. Try again shortly.",
    };
  }
}
