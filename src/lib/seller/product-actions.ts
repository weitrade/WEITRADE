"use server";

import { minor } from "@/lib/markets";
import { getEntitlements } from "@/lib/data/entitlements";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

import { getAuthContext, type AuthContext } from "@/lib/auth/session";
import {
  getSellerProductContext,
  type SellerProductContext,
} from "@/lib/data/products";
import type {
  ProductFormState,
  ProductImageMutationResult,
  ProductStatusActionState,
  UploadProductImageResult,
} from "@/lib/forms/state";
import {
  PRODUCT_ASSET_BUCKET,
  PRODUCT_SIGNED_URL_EXPIRY_SECONDS,
  buildProductImagePath,
  isValidProductImagePath,
} from "@/lib/products/assets";
import { MAX_PRODUCT_IMAGES } from "@/lib/products/limits";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { ProductRow } from "@/types/domain";
import { toFieldErrors } from "@/lib/validation/auth";
import {
  MAX_SHOP_IMAGE_BYTES,
  validateShopImage,
} from "@/lib/validation/image";
import {
  productFormSchema,
  productPublicationSchema,
  productValuesFromFormData,
  type ProductFieldName,
} from "@/lib/validation/product";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const uuidSchema = z.string().regex(UUID_PATTERN);
function pricedValues(form: FormData, currency: string) {
  const raw = productValuesFromFormData(form);
  return {
    ...raw,
    priceRwf: String(minor(raw.priceRwf, currency) ?? "invalid"),
  };
}
const createProductIdsSchema = z.object({ shopId: uuidSchema });
const productIdSchema = z.object({ productId: uuidSchema });
const deleteImageSchema = z.object({
  productId: uuidSchema,
  imageId: uuidSchema,
});
const reorderImagesSchema = z.object({
  productId: uuidSchema,
  imageIds: z
    .array(uuidSchema)
    .min(1)
    .max(MAX_PRODUCT_IMAGES)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      "Image ids must be unique.",
    ),
});

const NOT_CONNECTED_MESSAGE =
  "Product management is temporarily unavailable. Please try again shortly.";

const SESSION_EXPIRED_MESSAGE =
  "Your session has expired. Sign in again to manage products.";

const SELLER_ONLY_MESSAGE =
  "Only approved sellers can manage products. Check your seller application status.";

const STAFF_READ_ONLY_MESSAGE =
  "You have read-only access to products in this shop. Only approved seller owners and managers can change products.";

const SUSPENDED_PRODUCT_MESSAGE =
  "Suspended products are controlled by an administrator and cannot be changed by sellers.";

type ActionContext =
  | { ok: true; auth: AuthContext; context: SellerProductContext }
  | { ok: false; error: string };

async function loadActionContext(): Promise<ActionContext> {
  if (!getPublicSupabaseConfig()) {
    return { ok: false, error: NOT_CONNECTED_MESSAGE };
  }

  const auth = await getAuthContext();
  if (!auth) {
    return { ok: false, error: SESSION_EXPIRED_MESSAGE };
  }

  if (!auth.isSeller) {
    return { ok: false, error: SELLER_ONLY_MESSAGE };
  }

  const contextResult = await getSellerProductContext();
  if (contextResult.error || !contextResult.data) {
    return {
      ok: false,
      error: contextResult.error ?? NOT_CONNECTED_MESSAGE,
    };
  }

  return { ok: true, auth, context: contextResult.data };
}

function revalidateProductPaths(productId?: string, shopSlug?: string | null) {
  revalidatePath("/seller/products");
  revalidatePath("/seller/dashboard");
  if (productId) revalidatePath(`/seller/products/${productId}/edit`);
  revalidatePath("/");
  if (shopSlug) revalidatePath(`/shop/${shopSlug}`);
}

function translateProductWriteError(error: {
  code?: string;
  message?: string;
}): {
  message: string;
  fieldErrors?: Partial<Record<ProductFieldName, string>>;
} {
  const message = error.message?.toLowerCase() ?? "";

  if (
    error.code === "23505" ||
    message.includes("products_shop_sku_unique_idx") ||
    message.includes("duplicate key")
  ) {
    const skuMessage =
      "That SKU is already used by another product in this shop.";
    return { message: skuMessage, fieldErrors: { sku: skuMessage } };
  }

  if (
    error.code === "42501" ||
    message.includes("permission denied") ||
    message.includes("row-level security")
  ) {
    return {
      message:
        "Your account cannot change products for this shop right now. Only approved seller owners and managers can manage products.",
    };
  }

  if (message.includes("products_sku_format")) {
    const skuMessage =
      "SKU must start with a letter or number and use only letters, numbers, dots, dashes and underscores.";
    return { message: skuMessage, fieldErrors: { sku: skuMessage } };
  }

  if (
    message.includes("products_published_complete") ||
    (error.code === "23514" && message.includes("check constraint"))
  ) {
    return {
      message:
        "Some product details did not pass our checks. Review the highlighted fields and try again.",
    };
  }

  return {
    message: "We could not save this product right now. Try again shortly.",
  };
}

function translateRpcError(
  error: { code?: string; message?: string },
  action: "publish" | "archive",
): string {
  const message = error.message ?? "";
  const lower = message.toLowerCase();

  if (message.includes("Add at least one product image")) {
    return "Add at least one product image before publishing.";
  }
  if (message.includes("description")) {
    return "Add a product description of at least 20 characters before publishing.";
  }
  if (message.includes("price")) {
    return "Set a price greater than zero before publishing.";
  }
  if (message.includes("product name")) {
    return "Add a product name of at least 2 characters before publishing.";
  }
  if (lower.includes("suspended")) {
    return SUSPENDED_PRODUCT_MESSAGE;
  }
  if (lower.includes("approved or active")) {
    return "This shop must be approved or active before its products can be published.";
  }
  if (lower.includes("only draft or archived")) {
    return "Only draft or archived products can be published.";
  }
  if (lower.includes("only draft or published")) {
    return "Only draft or published products can be archived.";
  }
  if (
    error.code === "42501" ||
    lower.includes("permission denied") ||
    lower.includes("row-level security") ||
    lower.includes("not authorized")
  ) {
    return "Your account is not allowed to manage this product right now.";
  }

  return action === "publish"
    ? "We could not publish this product right now. Check that the product is complete and try again."
    : "We could not archive this product right now. Try again shortly.";
}

function translateStorageUploadError(error: { message?: string }): string {
  const message = error.message?.toLowerCase() ?? "";

  if (message.includes("bucket not found")) {
    return "Image uploads are temporarily unavailable. Please try again shortly.";
  }
  if (
    message.includes("maximum allowed size") ||
    message.includes("too large")
  ) {
    return "Images must be 2.5 MB or smaller.";
  }
  if (message.includes("mime type") || message.includes("invalid")) {
    return "Upload a PNG, JPG or WebP image. Other file types are not accepted.";
  }
  if (
    message.includes("row-level security") ||
    message.includes("not allowed") ||
    message.includes("unauthorized")
  ) {
    return "You do not have permission to upload images for this product.";
  }

  return "We could not upload that image right now. Try again shortly.";
}

async function fetchManagedProduct(
  context: SellerProductContext,
  productId: string,
): Promise<
  | {
      ok: true;
      product: ProductRow;
      shop: SellerProductContext["shops"][number];
    }
  | { ok: false; error: string }
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", productId)
    .limit(1)
    .returns<ProductRow[]>();

  if (error) {
    console.error("Unable to load the product for action.", error);
    return {
      ok: false,
      error: "We could not load this product right now. Try again shortly.",
    };
  }

  const product = data?.[0];
  if (!product) {
    return {
      ok: false,
      error: "We could not find this product in your workspace.",
    };
  }

  const shop = context.shops.find((item) => item.id === product.shop_id);
  if (!shop) {
    return {
      ok: false,
      error: "We could not find this product in your workspace.",
    };
  }

  return { ok: true, product, shop };
}

/**
 * Create a new product as a draft. Only whitelisted form fields and a
 * server-validated shop id are written; status and ownership are never taken
 * from client input.
 */
export async function createProductAction(
  _previousState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const idsParsed = createProductIdsSchema.safeParse({
    shopId: String(formData.get("shopId") ?? ""),
  });
  if (!idsParsed.success) {
    return {
      status: "error",
      message: "Choose a shop for this product.",
    };
  }
  const shopId = idsParsed.data.shopId;

  const loaded = await loadActionContext();
  if (!loaded.ok) return { status: "error", message: loaded.error };

  const shop = loaded.context.shops.find(
    (item) => item.id === shopId && item.canManage,
  );
  if (!shop) {
    return {
      status: "error",
      message: STAFF_READ_ONLY_MESSAGE,
    };
  }

  const parsed = productFormSchema.safeParse(
    pricedValues(formData, shop.currency),
  );
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors: toFieldErrors<ProductFieldName>(parsed.error),
    };
  }
  try {
    const plan = await getEntitlements(shop.id);
    if (!plan)
      return {
        status: "error",
        message: "Could not verify the product limit. Please retry.",
      };
    if (plan.used >= plan.limit) {
      return {
        status: "error",
        message:
          "This shop has reached its product limit. Drafts and archived products count toward the limit.",
      };
    }
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("products")
      .insert({
        shop_id: shop.id,
        name: parsed.data.name,
        description: parsed.data.description,
        category: parsed.data.category,
        price_rwf: parsed.data.priceRwf,
        stock_quantity: parsed.data.stockQuantity,
        sku: parsed.data.sku,
      })
      .select("id")
      .returns<Array<{ id: string }>>();

    if (error) {
      console.error("Unable to create the product.", error);
      return {
        status: "error",
        ...translateProductWriteError(error),
      };
    }

    const row = data?.[0];
    if (!row) {
      return {
        status: "error",
        message:
          "We could not create your product right now. Try again shortly.",
      };
    }

    revalidateProductPaths(row.id, shop.slug);

    return {
      status: "success",
      message: "Product saved as a draft.",
      productId: row.id,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unexpected product creation failure.", error);
    return {
      status: "error",
      message: "We could not create your product right now. Try again shortly.",
    };
  }
}

/**
 * Update allowed product fields of an existing product the signed-in seller
 * manages. Status, shop ownership, suspension and moderation fields are never
 * written here.
 */
export async function updateProductAction(
  _previousState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const idsParsed = productIdSchema.safeParse({
    productId: String(formData.get("productId") ?? ""),
  });
  if (!idsParsed.success) {
    return {
      status: "error",
      message: "We could not find this product in your workspace.",
    };
  }
  const productId = idsParsed.data.productId;

  const loaded = await loadActionContext();
  if (!loaded.ok) return { status: "error", message: loaded.error };

  try {
    const fetched = await fetchManagedProduct(loaded.context, productId);
    if (!fetched.ok) return { status: "error", message: fetched.error };

    if (!fetched.shop.canManage) {
      return { status: "error", message: STAFF_READ_ONLY_MESSAGE };
    }

    if (fetched.product.status === "suspended") {
      return { status: "error", message: SUSPENDED_PRODUCT_MESSAGE };
    }

    const schema =
      fetched.product.status === "published"
        ? productPublicationSchema
        : productFormSchema;
    const parsed = schema.safeParse(
      pricedValues(formData, fetched.shop.currency),
    );

    if (!parsed.success) {
      return {
        status: "error",
        message:
          fetched.product.status === "published"
            ? "A published product needs a description of at least 20 characters and a price above zero."
            : "Check the highlighted fields and try again.",
        fieldErrors: toFieldErrors<ProductFieldName>(parsed.error),
      };
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("products")
      .update({
        name: parsed.data.name,
        description: parsed.data.description,
        category: parsed.data.category,
        price_rwf: parsed.data.priceRwf,
        stock_quantity: parsed.data.stockQuantity,
        sku: parsed.data.sku,
      })
      .eq("id", productId)
      .select("id")
      .returns<Array<{ id: string }>>();

    if (error) {
      console.error("Unable to update the product.", error);
      return { status: "error", ...translateProductWriteError(error) };
    }

    if (!data?.[0]) {
      return {
        status: "error",
        message:
          "We could not save this product right now. It may no longer be editable.",
      };
    }

    revalidateProductPaths(productId, fetched.shop.slug);
    return { status: "success", message: "Product changes saved." };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unexpected product update failure.", error);
    return {
      status: "error",
      message: "We could not save this product right now. Try again shortly.",
    };
  }
}

/** Publish a draft or archived product through the Stage 3A database RPC. */
export async function publishProductAction(
  _previousState: ProductStatusActionState,
  formData: FormData,
): Promise<ProductStatusActionState> {
  const idsParsed = productIdSchema.safeParse({
    productId: String(formData.get("productId") ?? ""),
  });
  if (!idsParsed.success) {
    return {
      status: "error",
      message: "We could not find this product in your workspace.",
    };
  }
  const productId = idsParsed.data.productId;

  const loaded = await loadActionContext();
  if (!loaded.ok) return { status: "error", message: loaded.error };

  try {
    const fetched = await fetchManagedProduct(loaded.context, productId);
    if (!fetched.ok) return { status: "error", message: fetched.error };

    if (!fetched.shop.canManage) {
      return { status: "error", message: STAFF_READ_ONLY_MESSAGE };
    }

    if (fetched.product.status === "suspended") {
      return { status: "error", message: SUSPENDED_PRODUCT_MESSAGE };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("publish_product", {
      p_product_id: productId,
    });

    if (error) {
      console.error("Unable to publish the product.", error);
      return { status: "error", message: translateRpcError(error, "publish") };
    }

    if (!data) {
      return {
        status: "error",
        message:
          "We could not publish this product right now. Try again shortly.",
      };
    }

    revalidateProductPaths(productId, fetched.shop.slug);
    return { status: "success", message: "Product published." };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unexpected product publish failure.", error);
    return {
      status: "error",
      message:
        "We could not publish this product right now. Try again shortly.",
    };
  }
}

/** Archive a draft or published product through the Stage 3A database RPC. */
export async function archiveProductAction(
  _previousState: ProductStatusActionState,
  formData: FormData,
): Promise<ProductStatusActionState> {
  const idsParsed = productIdSchema.safeParse({
    productId: String(formData.get("productId") ?? ""),
  });
  if (!idsParsed.success) {
    return {
      status: "error",
      message: "We could not find this product in your workspace.",
    };
  }
  const productId = idsParsed.data.productId;

  const loaded = await loadActionContext();
  if (!loaded.ok) return { status: "error", message: loaded.error };

  try {
    const fetched = await fetchManagedProduct(loaded.context, productId);
    if (!fetched.ok) return { status: "error", message: fetched.error };

    if (!fetched.shop.canManage) {
      return { status: "error", message: STAFF_READ_ONLY_MESSAGE };
    }

    if (fetched.product.status === "suspended") {
      return { status: "error", message: SUSPENDED_PRODUCT_MESSAGE };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("archive_product", {
      p_product_id: productId,
    });

    if (error) {
      console.error("Unable to archive the product.", error);
      return { status: "error", message: translateRpcError(error, "archive") };
    }

    if (!data) {
      return {
        status: "error",
        message:
          "We could not archive this product right now. Try again shortly.",
      };
    }

    revalidateProductPaths(productId, fetched.shop.slug);
    return { status: "success", message: "Product archived." };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unexpected product archive failure.", error);
    return {
      status: "error",
      message:
        "We could not archive this product right now. Try again shortly.",
    };
  }
}

/**
 * Upload one product image to the private product-assets bucket and attach it
 * to an existing non-suspended product. Magic bytes, size, seller role, shop
 * management and product ownership are verified server-side. Object names are
 * generated and uploaded with upsert disabled.
 */
export async function uploadProductImageAction(
  formData: FormData,
): Promise<UploadProductImageResult> {
  const idsParsed = productIdSchema.safeParse({
    productId: String(formData.get("productId") ?? ""),
  });
  if (!idsParsed.success) {
    return {
      ok: false,
      error: "We could not find this product in your workspace.",
    };
  }
  const productId = idsParsed.data.productId;

  const file = formData.get("file");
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

  const loaded = await loadActionContext();
  if (!loaded.ok) return { ok: false, error: loaded.error };

  try {
    const fetched = await fetchManagedProduct(loaded.context, productId);
    if (!fetched.ok) return { ok: false, error: fetched.error };

    if (!fetched.shop.canManage) {
      return { ok: false, error: STAFF_READ_ONLY_MESSAGE };
    }

    if (fetched.product.status === "suspended") {
      return { ok: false, error: SUSPENDED_PRODUCT_MESSAGE };
    }

    const supabase = await createClient();
    const { data: existing, error: existingError } = await supabase
      .from("product_images")
      .select("position")
      .eq("product_id", productId)
      .returns<Array<{ position: number }>>();

    if (existingError) {
      console.error("Unable to load existing product images.", existingError);
      return {
        ok: false,
        error: "We could not load product images right now. Try again shortly.",
      };
    }

    const existingImages = existing ?? [];
    if (existingImages.length >= MAX_PRODUCT_IMAGES) {
      return {
        ok: false,
        error: `A product can have up to ${MAX_PRODUCT_IMAGES} images. Remove one before adding another.`,
      };
    }

    const maxPosition = existingImages.reduce(
      (highest, row) => Math.max(highest, row.position),
      -1,
    );
    const nextPosition = Math.min(20, maxPosition + 1);

    let objectPath: string;
    try {
      objectPath = buildProductImagePath({
        uploaderId: loaded.auth.user.id,
        shopId: fetched.product.shop_id,
        productId,
        imageId: crypto.randomUUID(),
        extension: validation.image.extension,
      });
    } catch (pathError) {
      console.error("Unable to build a product image path.", pathError);
      return {
        ok: false,
        error: "We could not prepare that image upload. Try again shortly.",
      };
    }

    const { error: uploadError } = await supabase.storage
      .from(PRODUCT_ASSET_BUCKET)
      .upload(objectPath, bytes, {
        contentType: validation.image.mime,
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadError) {
      console.error("Unable to upload product image.", uploadError);
      return { ok: false, error: translateStorageUploadError(uploadError) };
    }

    const { data: inserted, error: insertError } = await supabase
      .from("product_images")
      .insert({
        product_id: productId,
        object_path: objectPath,
        alt_text: null,
        position: nextPosition,
      })
      .select("id, object_path, alt_text, position")
      .returns<
        Array<{
          id: string;
          object_path: string;
          alt_text: string | null;
          position: number;
        }>
      >();

    if (insertError || !inserted?.[0]) {
      console.error("Unable to attach uploaded product image.", insertError);
      // Clean up the orphan object so rejected uploads do not linger.
      const { error: cleanupError } = await supabase.storage
        .from(PRODUCT_ASSET_BUCKET)
        .remove([objectPath]);
      if (cleanupError) {
        console.error(
          "Unable to clean up rejected product image.",
          cleanupError,
        );
      }

      return {
        ok: false,
        error: insertError
          ? translateProductWriteError(insertError).message
          : "We could not attach that image right now. Try again shortly.",
      };
    }

    const row = inserted[0];
    let signedUrl: string | null = null;
    try {
      const { data: signed, error: signError } = await supabase.storage
        .from(PRODUCT_ASSET_BUCKET)
        .createSignedUrl(objectPath, PRODUCT_SIGNED_URL_EXPIRY_SECONDS);
      if (signError) {
        console.error("Unable to sign uploaded product image.", signError);
      } else {
        signedUrl = signed?.signedUrl ?? null;
      }
    } catch (signError) {
      console.error("Unable to sign uploaded product image.", signError);
    }

    revalidateProductPaths(productId, fetched.shop.slug);

    return {
      ok: true,
      image: {
        id: row.id,
        objectPath: row.object_path,
        altText: row.alt_text,
        position: row.position,
        signedUrl,
      },
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unexpected product image upload failure.", error);
    return {
      ok: false,
      error: "We could not upload that image right now. Try again shortly.",
    };
  }
}

/**
 * Remove one product image. The metadata row is deleted first under RLS and
 * the published-product trigger; the storage object is removed only after the
 * database deletion succeeds. The UI removes the image only on { ok: true }.
 */
export async function deleteProductImageAction(
  formData: FormData,
): Promise<ProductImageMutationResult> {
  const idsParsed = deleteImageSchema.safeParse({
    productId: String(formData.get("productId") ?? ""),
    imageId: String(formData.get("imageId") ?? ""),
  });
  if (!idsParsed.success) {
    return {
      ok: false,
      error:
        "We could not find that product image. Refresh the page and try again.",
    };
  }
  const { productId, imageId } = idsParsed.data;

  const loaded = await loadActionContext();
  if (!loaded.ok) return { ok: false, error: loaded.error };

  try {
    const fetched = await fetchManagedProduct(loaded.context, productId);
    if (!fetched.ok) return { ok: false, error: fetched.error };

    if (!fetched.shop.canManage) {
      return { ok: false, error: STAFF_READ_ONLY_MESSAGE };
    }

    if (fetched.product.status === "suspended") {
      return { ok: false, error: SUSPENDED_PRODUCT_MESSAGE };
    }

    const supabase = await createClient();
    const { data: rows, error: rowError } = await supabase
      .from("product_images")
      .select("id, object_path")
      .eq("id", imageId)
      .eq("product_id", productId)
      .limit(1)
      .returns<Array<{ id: string; object_path: string }>>();

    if (rowError) {
      console.error("Unable to load the product image for deletion.", rowError);
      return {
        ok: false,
        error: "We could not load that image right now. Try again shortly.",
      };
    }

    const image = rows?.[0];
    if (!image) {
      return {
        ok: false,
        error:
          "This image is no longer attached to the product. Refresh the page.",
      };
    }

    const { data: deleted, error: deleteError } = await supabase
      .from("product_images")
      .delete()
      .eq("id", imageId)
      .eq("product_id", productId)
      .select("id, object_path")
      .returns<Array<{ id: string; object_path: string }>>();

    if (deleteError) {
      console.error("Unable to delete the product image.", deleteError);
      const message = deleteError.message ?? "";
      const lower = message.toLowerCase();

      if (
        message.includes("published product must keep at least one image") ||
        lower.includes("at least one image")
      ) {
        return {
          ok: false,
          error:
            "A published product must keep at least one image. Archive the product before removing its last image.",
        };
      }

      if (
        deleteError.code === "42501" ||
        lower.includes("row-level security") ||
        lower.includes("permission denied")
      ) {
        return {
          ok: false,
          error: STAFF_READ_ONLY_MESSAGE,
        };
      }

      return {
        ok: false,
        error: "We could not remove that image right now. Try again shortly.",
      };
    }

    if (!deleted?.[0]) {
      return {
        ok: false,
        error:
          "We could not remove that image right now. Refresh the page and try again.",
      };
    }

    if (isValidProductImagePath(deleted[0].object_path)) {
      const { error: removeError } = await supabase.storage
        .from(PRODUCT_ASSET_BUCKET)
        .remove([deleted[0].object_path]);
      if (removeError) {
        console.error(
          "Product image metadata was deleted but storage cleanup failed.",
          removeError,
        );
      }
    }

    revalidateProductPaths(productId, fetched.shop.slug);
    return { ok: true };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unexpected product image deletion failure.", error);
    return {
      ok: false,
      error: "We could not remove that image right now. Try again shortly.",
    };
  }
}

/**
 * Reorder a product's images by updating their positions under RLS. The client
 * sends only image ids in the desired order; object paths stay server-side.
 */
export async function reorderProductImagesAction(
  formData: FormData,
): Promise<ProductImageMutationResult> {
  let parsedIds: unknown;
  try {
    parsedIds = JSON.parse(String(formData.get("imageIds") ?? ""));
  } catch {
    return {
      ok: false,
      error: "The image order was not valid. Refresh the page and try again.",
    };
  }

  const idsParsed = reorderImagesSchema.safeParse({
    productId: String(formData.get("productId") ?? ""),
    imageIds: parsedIds,
  });
  if (!idsParsed.success) {
    return {
      ok: false,
      error: "The image order was not valid. Refresh the page and try again.",
    };
  }
  const { productId, imageIds } = idsParsed.data;

  const loaded = await loadActionContext();
  if (!loaded.ok) return { ok: false, error: loaded.error };

  try {
    const fetched = await fetchManagedProduct(loaded.context, productId);
    if (!fetched.ok) return { ok: false, error: fetched.error };

    if (!fetched.shop.canManage) {
      return { ok: false, error: STAFF_READ_ONLY_MESSAGE };
    }

    if (fetched.product.status === "suspended") {
      return { ok: false, error: SUSPENDED_PRODUCT_MESSAGE };
    }

    const supabase = await createClient();
    const { data: rows, error: rowsError } = await supabase
      .from("product_images")
      .select("id")
      .eq("product_id", productId)
      .returns<Array<{ id: string }>>();

    if (rowsError) {
      console.error("Unable to load product images for reordering.", rowsError);
      return {
        ok: false,
        error: "We could not load product images right now. Try again shortly.",
      };
    }

    const existingIds = new Set((rows ?? []).map((row) => row.id));
    if (
      existingIds.size !== imageIds.length ||
      imageIds.some((id) => !existingIds.has(id))
    ) {
      return {
        ok: false,
        error:
          "The product images changed. Refresh the page and try the new order again.",
      };
    }

    for (let index = 0; index < imageIds.length; index += 1) {
      const { data: updated, error: updateError } = await supabase
        .from("product_images")
        .update({ position: index })
        .eq("id", imageIds[index])
        .eq("product_id", productId)
        .select("id")
        .returns<Array<{ id: string }>>();

      if (updateError || !updated?.[0]) {
        console.error("Unable to update product image position.", updateError);
        return {
          ok: false,
          error:
            "We could not save the new image order. Refresh the page and try again.",
        };
      }
    }

    revalidateProductPaths(productId, fetched.shop.slug);
    return { ok: true };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unexpected product image reorder failure.", error);
    return {
      ok: false,
      error:
        "We could not save the new image order right now. Try again shortly.",
    };
  }
}
