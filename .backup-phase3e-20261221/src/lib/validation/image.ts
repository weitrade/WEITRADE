export const MAX_SHOP_IMAGE_BYTES = 2_621_440; // 2.5 MB, mirrored by the storage bucket.

export const SHOP_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export type ShopImageMime = (typeof SHOP_IMAGE_TYPES)[number];

export interface DetectedImageType {
  mime: ShopImageMime;
  extension: "png" | "jpg" | "webp";
}

/** Identify PNG, JPEG and WebP from magic bytes, never from the file name. */
export function detectImageType(bytes: Uint8Array): DetectedImageType | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: "image/png", extension: "png" };
  }

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", extension: "jpg" };
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: "image/webp", extension: "webp" };
  }

  return null;
}

export type ShopImageValidation =
  | { ok: true; image: DetectedImageType }
  | { ok: false; error: string };

/**
 * Strict upload validation: non-empty, under the size limit, allowed magic
 * bytes, and the browser-declared MIME type (when present) must agree with the
 * detected content type.
 */
export function validateShopImage(input: {
  size: number;
  declaredType: string | null | undefined;
  bytes: Uint8Array;
}): ShopImageValidation {
  const { size, declaredType, bytes } = input;

  if (size <= 0 || bytes.length === 0) {
    return { ok: false, error: "Choose an image file to upload." };
  }

  if (size > MAX_SHOP_IMAGE_BYTES || bytes.length > MAX_SHOP_IMAGE_BYTES) {
    return { ok: false, error: "Images must be 2.5 MB or smaller." };
  }

  const image = detectImageType(bytes);

  if (!image) {
    return {
      ok: false,
      error: "Upload a PNG, JPG or WebP image. Other file types are not accepted.",
    };
  }

  const declared = (declaredType ?? "").trim().toLowerCase();

  if (declared && declared !== image.mime) {
    return {
      ok: false,
      error: "The file contents do not match its image type. Export it again and retry.",
    };
  }

  return { ok: true, image };
}
