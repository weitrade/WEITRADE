/**
 * Soft product image count limit shared by the upload UI and server action.
 * The database position column allows positions 0-20; this lower cap keeps
 * product galleries manageable in the seller workspace.
 */
export const MAX_PRODUCT_IMAGES = 12;
