import "server-only";

import { unstable_rethrow } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import {
  PRODUCT_ASSET_BUCKET,
  PRODUCT_SIGNED_URL_EXPIRY_SECONDS,
  isValidProductImagePath,
  type ProductImageExtension,
} from "@/lib/products/assets";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_PRODUCT_IDS_PER_REQUEST = 100;

interface ProductImageRow {
  id: string;
  product_id: string;
  object_path: string;
  alt_text: string | null;
  position: number;
}

export interface SignedProductImage {
  id: string;
  productId: string;
  objectPath: string;
  altText: string | null;
  position: number;
  signedUrl: string;
  expiresInSeconds: number;
}

/**
 * Load product images under the caller's RLS and return short-lived signed
 * URLs keyed by product id.
 *
 * Security rules:
 * - Input is product ids only, never client-supplied object paths.
 * - Object paths come from product_images rows that RLS returned.
 * - Storage policies check signing permission when createSignedUrls runs.
 * - Signed URLs are returned only to the caller and are never stored.
 */
export async function getSignedProductImages(
  productIds: readonly string[],
): Promise<Record<string, SignedProductImage[]>> {
  const ids = [...new Set(productIds)]
    .filter((id) => UUID_PATTERN.test(id))
    .slice(0, MAX_PRODUCT_IDS_PER_REQUEST);

  if (ids.length === 0) return {};

  try {
    const supabase = await createClient();

    const { data: rows, error } = await supabase
      .from("product_images")
      .select("id, product_id, object_path, alt_text, position")
      .in("product_id", ids)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });

    if (error || !rows || rows.length === 0) return {};

    const imageRows = (rows as ProductImageRow[]).filter((row) =>
      isValidProductImagePath(row.object_path),
    );

    const paths = [...new Set(imageRows.map((row) => row.object_path))];
    if (paths.length === 0) return {};

    const { data: signed, error: signError } = await supabase.storage
      .from(PRODUCT_ASSET_BUCKET)
      .createSignedUrls(paths, PRODUCT_SIGNED_URL_EXPIRY_SECONDS);

    if (signError || !signed || signed.length === 0) return {};

    const urlByPath = new Map<string, string>();
    for (const item of signed) {
      if (item.path && item.signedUrl && !item.error) {
        urlByPath.set(item.path, item.signedUrl);
      }
    }

    const result: Record<string, SignedProductImage[]> = {};
    for (const row of imageRows) {
      const signedUrl = urlByPath.get(row.object_path);
      if (!signedUrl) continue;

      const list = (result[row.product_id] ??= []);
      list.push({
        id: row.id,
        productId: row.product_id,
        objectPath: row.object_path,
        altText: row.alt_text,
        position: row.position,
        signedUrl,
        expiresInSeconds: PRODUCT_SIGNED_URL_EXPIRY_SECONDS,
      });
    }

    return result;
  } catch (error) {
    unstable_rethrow(error);
    return {};
  }
}

export function isProductImageExtension(value: string): value is ProductImageExtension {
  return value === "png" || value === "jpg" || value === "webp";
}
