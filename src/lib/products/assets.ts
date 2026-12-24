/**
 * Pure helpers for the PRIVATE product-assets Storage bucket.
 *
 * Product images are stored as object paths in the database. Signed URLs are
 * generated on demand by the server and are never persisted.
 */
export const PRODUCT_ASSET_BUCKET = "product-assets";
export const PRODUCT_SIGNED_URL_EXPIRY_SECONDS = 900;

export const PRODUCT_IMAGE_EXTENSIONS = ["png", "jpg", "webp"] as const;
export type ProductImageExtension = (typeof PRODUCT_IMAGE_EXTENSIONS)[number];

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const UUID_PATTERN = new RegExp(`^${UUID}$`);
const LEGACY_USER_ID = `${UUID}`;
const CLERK_USER_ID = "user_[A-Za-z0-9]{8,64}";
const USER_FOLDER = `(?:${LEGACY_USER_ID}|${CLERK_USER_ID})`;
const UPLOADER_ID_PATTERN = new RegExp(`^(?:${LEGACY_USER_ID}|${CLERK_USER_ID})$`);
const EXTENSION_PATTERN = new RegExp(`^(png|jpg|webp)$`);

export const PRODUCT_IMAGE_PATH_PATTERN = new RegExp(
  `^${USER_FOLDER}/${UUID}/${UUID}/${UUID}\\.(png|jpg|webp)$`,
);

export interface ProductImagePathInput {
  uploaderId: string;
  shopId: string;
  productId: string;
  imageId: string;
  extension: ProductImageExtension;
}

/**
 * Path layout: <uploader_user_id>/<shop_id>/<product_id>/<image_id>.<ext>.
 * The uploader folder is the Clerk user id (text, for example user_2abc...);
 * shop, product and image ids stay lowercase UUIDs so application and
 * database checks agree.
 */
export function buildProductImagePath(input: ProductImagePathInput): string {
  const { uploaderId, shopId, productId, imageId, extension } = input;

  if (!UPLOADER_ID_PATTERN.test(uploaderId)) {
    throw new Error("Product image uploader id is invalid.");
  }

  if (
    !UUID_PATTERN.test(shopId) ||
    !UUID_PATTERN.test(productId) ||
    !UUID_PATTERN.test(imageId)
  ) {
    throw new Error("Product image path IDs must be lowercase UUIDs.");
  }

  if (!EXTENSION_PATTERN.test(extension)) {
    throw new Error("Product image extension must be png, jpg or webp.");
  }

  return `${uploaderId}/${shopId}/${productId}/${imageId}.${extension}`;
}

export function isValidProductImagePath(value: string | null | undefined): value is string {
  return typeof value === "string" && PRODUCT_IMAGE_PATH_PATTERN.test(value);
}

/** Split a valid path into its owner ids. Returns null for unsafe paths. */
export function parseProductImagePath(objectPath: string | null | undefined): {
  uploaderId: string;
  shopId: string;
  productId: string;
  imageId: string;
  extension: ProductImageExtension;
} | null {
  if (!isValidProductImagePath(objectPath)) return null;
  const [uploaderId, shopId, productId, fileName] = objectPath.split("/");
  const dot = fileName.lastIndexOf(".");
  const imageId = fileName.slice(0, dot);
  const extension = fileName.slice(dot + 1) as ProductImageExtension;
  return { uploaderId, shopId, productId, imageId, extension };
}
