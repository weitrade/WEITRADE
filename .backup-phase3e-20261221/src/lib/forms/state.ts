import type { ProductFieldName } from "@/lib/validation/product";
import type { SellerApplicationFieldName } from "@/lib/validation/seller";
import type { ShopFieldName } from "@/lib/validation/shop";

export type FormStatus = "idle" | "error" | "success";

export interface SellerApplicationFormState {
  status: FormStatus;
  message?: string;
  fieldErrors?: Partial<Record<SellerApplicationFieldName, string>>;
}

export const initialSellerApplicationFormState: SellerApplicationFormState = {
  status: "idle",
};

export interface ShopFormState {
  status: FormStatus;
  message?: string;
  fieldErrors?: Partial<Record<ShopFieldName, string>>;
}

export const initialShopFormState: ShopFormState = { status: "idle" };

export interface ModerationFormState {
  status: FormStatus;
  message?: string;
  fieldErrors?: { action?: string; note?: string };
}

export const initialModerationFormState: ModerationFormState = { status: "idle" };

export interface UploadShopAssetResult {
  ok: boolean;
  url?: string;
  error?: string;
}

export interface SlugCheckResult {
  status: "invalid" | "available" | "taken" | "error";
  message?: string;
}

export interface ProductFormState {
  status: FormStatus;
  message?: string;
  fieldErrors?: Partial<Record<ProductFieldName, string>>;
  productId?: string;
}

export const initialProductFormState: ProductFormState = { status: "idle" };

export interface ProductStatusActionState {
  status: FormStatus;
  message?: string;
}

export const initialProductStatusActionState: ProductStatusActionState = {
  status: "idle",
};

export interface UploadedProductImage {
  id: string;
  objectPath: string;
  altText: string | null;
  position: number;
  signedUrl: string | null;
}

export interface UploadProductImageResult {
  ok: boolean;
  error?: string;
  image?: UploadedProductImage;
}

export interface ProductImageMutationResult {
  ok: boolean;
  error?: string;
}
