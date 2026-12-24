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
