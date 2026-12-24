export type AuthFieldName =
  | "fullName"
  | "email"
  | "password"
  | "confirmPassword"
  | "termsAccepted";

export interface AuthFormState {
  status: "idle" | "error" | "success";
  message?: string;
  maskedEmail?: string;
  email?: string;
  cooldownSeconds?: number;
  fieldErrors?: Partial<Record<AuthFieldName, string>>;
}

export const initialAuthFormState: AuthFormState = { status: "idle" };

export type ProfileFieldName = "fullName" | "phone" | "bio";

export interface ProfileFormState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<ProfileFieldName, string>>;
}

export const initialProfileFormState: ProfileFormState = { status: "idle" };
