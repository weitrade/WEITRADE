"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { translateAuthError } from "@/lib/auth/errors";
import type { AuthFormState } from "@/lib/auth/form-state";
import { maskEmail } from "@/lib/auth/mfa";
import { isOAuthProviderEnabled, type SupportedOAuthProvider } from "@/lib/auth/providers";
import { getHomePathForRoles } from "@/lib/auth/roles";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/types/domain";
import { getSiteUrl, safeNextPath } from "@/lib/utils";
import {
  RESEND_COOLDOWN_SECONDS,
  changeEmailSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  getRemainingCooldownSeconds,
  loginSchema,
  magicLinkSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  toFieldErrors,
} from "@/lib/validation/auth";

const NOT_CONFIGURED_MESSAGE =
  "Sign-in is temporarily unavailable right now. Please try again shortly.";

const RESEND_COOKIE_NAME = "wt_verify_resend_at";

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

async function resolveRoleHome(
  supabase: ServerSupabaseClient,
  userId: string,
): Promise<string> {
  const { data } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .returns<{ role: AppRole }[]>();

  return getHomePathForRoles((data ?? []).map((row) => row.role));
}

async function readResendCooldown(): Promise<number> {
  const store = await cookies();
  const raw = store.get(RESEND_COOKIE_NAME)?.value;
  const parsed = raw ? Number(raw) : null;
  return getRemainingCooldownSeconds(parsed);
}

async function markResendSent(): Promise<void> {
  const store = await cookies();
  store.set(RESEND_COOKIE_NAME, String(Date.now()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: RESEND_COOLDOWN_SECONDS,
  });
}

export async function loginAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    next: String(formData.get("next") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  let supabase: ServerSupabaseClient;

  try {
    supabase = await createClient();
  } catch {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  let result: Awaited<ReturnType<ServerSupabaseClient["auth"]["signInWithPassword"]>>;

  try {
    result = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
  } catch {
    return {
      status: "error",
      message: "Sign-in is temporarily unavailable. Try again shortly.",
    };
  }

  if (result.error || !result.data.user) {
    const message = translateAuthError(result.error);
    const isUnconfirmed = result.error?.message?.toLowerCase().includes("email not confirmed");

    return {
      status: "error",
      message,
      email: isUnconfirmed ? parsed.data.email : undefined,
      maskedEmail: isUnconfirmed ? maskEmail(parsed.data.email) : undefined,
      fieldErrors:
        result.error?.message?.toLowerCase().includes("invalid login credentials")
          ? { password: "Email or password is incorrect." }
          : undefined,
    };
  }

  const requestedNext = safeNextPath(parsed.data.next, "");
  const target = requestedNext || (await resolveRoleHome(supabase, result.data.user.id));

  redirect(target);
}

export async function signInWithMagicLinkAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = magicLinkSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    next: String(formData.get("next") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter a valid email address.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const remaining = await readResendCooldown();
  if (remaining > 0) {
    return {
      status: "error",
      message: `Please wait ${remaining} seconds before requesting another sign-in link.`,
      cooldownSeconds: remaining,
    };
  }

  try {
    const supabase = await createClient();
    const requestedNext = safeNextPath(parsed.data.next, "/customer/dashboard");
    const emailRedirectTo = `${getSiteUrl()}/auth/callback?next=${encodeURIComponent(requestedNext)}`;

    await supabase.auth.signInWithOtp({
      email: parsed.data.email,
      options: {
        emailRedirectTo,
        shouldCreateUser: false,
      },
    });
    await markResendSent();
  } catch {
    // Keep generic response so account existence is never revealed.
  }

  return {
    status: "success",
    maskedEmail: maskEmail(parsed.data.email),
    cooldownSeconds: RESEND_COOLDOWN_SECONDS,
    message: `If an account exists for ${maskEmail(parsed.data.email)}, we sent a one-time sign-in link. It expires within an hour.`,
  };
}

export async function registerAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = registerSchema.safeParse({
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
    termsAccepted: String(formData.get("termsAccepted") ?? ""),
    next: String(formData.get("next") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  let supabase: ServerSupabaseClient;

  try {
    supabase = await createClient();
  } catch {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const intent = formData.get("intent") === "seller" ? "seller" : "customer";
  const requestedNext = safeNextPath(parsed.data.next, "");
  const redirectTarget =
    intent === "seller" ? "/seller/onboarding" : requestedNext || "/customer/dashboard";
  const emailRedirectTo = `${getSiteUrl()}/auth/callback?type=signup&next=${encodeURIComponent(redirectTarget)}`;

  let result: Awaited<ReturnType<ServerSupabaseClient["auth"]["signUp"]>>;

  try {
    result = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: {
          // Display data only. Roles are assigned exclusively by database triggers.
          full_name: parsed.data.fullName,
        },
        emailRedirectTo,
      },
    });
  } catch {
    return {
      status: "error",
      message: "Sign-up is temporarily unavailable. Try again shortly.",
    };
  }

  if (result.error) {
    return { status: "error", message: translateAuthError(result.error) };
  }

  const user = result.data.user;
  if (!result.data.session || !user) {
    await markResendSent();
    return {
      status: "success",
      email: parsed.data.email,
      maskedEmail: maskEmail(parsed.data.email),
      cooldownSeconds: RESEND_COOLDOWN_SECONDS,
      message: `We sent a verification link to ${maskEmail(parsed.data.email)}. Open it to activate your account before signing in.`,
    };
  }

  const target = requestedNext || (await resolveRoleHome(supabase, user.id));
  redirect(target);
}

export async function resendVerificationAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = resendVerificationSchema.safeParse({
    email: String(formData.get("email") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter a valid email address.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const remaining = await readResendCooldown();
  if (remaining > 0) {
    return {
      status: "error",
      message: `Please wait ${remaining} seconds before requesting another email.`,
      cooldownSeconds: remaining,
    };
  }

  try {
    const supabase = await createClient();
    const emailRedirectTo = `${getSiteUrl()}/auth/callback?type=signup&next=${encodeURIComponent("/customer/dashboard")}`;
    await supabase.auth.resend({
      type: "signup",
      email: parsed.data.email,
      options: { emailRedirectTo },
    });
    await markResendSent();
  } catch {
    // Generic response to prevent email enumeration.
  }

  return {
    status: "success",
    maskedEmail: maskEmail(parsed.data.email),
    cooldownSeconds: RESEND_COOLDOWN_SECONDS,
    message: `If ${maskEmail(parsed.data.email)} is waiting for verification, we sent a fresh link. Check your inbox and spam folder.`,
  };
}

export async function forgotPasswordAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: String(formData.get("email") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter a valid email address.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const remaining = await readResendCooldown();
  if (remaining > 0) {
    return {
      status: "error",
      message: `Please wait ${remaining} seconds before requesting another reset link.`,
      cooldownSeconds: remaining,
    };
  }

  try {
    const supabase = await createClient();
    const redirectTo = `${getSiteUrl()}/auth/callback?type=recovery&next=${encodeURIComponent("/reset-password")}`;
    await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo });
    await markResendSent();
  } catch {
    // Always return a generic response so callers cannot enumerate accounts.
  }

  return {
    status: "success",
    maskedEmail: maskEmail(parsed.data.email),
    cooldownSeconds: RESEND_COOLDOWN_SECONDS,
    message: `If an account exists for ${maskEmail(parsed.data.email)}, we sent a password reset link. It expires within an hour.`,
  };
}

export async function resetPasswordAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = resetPasswordSchema.safeParse({
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        status: "error",
        message: "Your reset link has expired or is invalid. Request a new password reset email.",
      };
    }

    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      return { status: "error", message: translateAuthError(error) };
    }

    await supabase.auth.signOut({ scope: "others" });
    return {
      status: "success",
      message: "Your password has been updated. Other active sessions were signed out.",
    };
  } catch {
    return {
      status: "error",
      message: "We could not update your password right now. Please try again shortly.",
    };
  }
}

export async function changePasswordAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = changePasswordSchema.safeParse({
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { status: "error", message: "Sign in again to change your password." };
    }

    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      return { status: "error", message: translateAuthError(error) };
    }

    await supabase.auth.signOut({ scope: "others" });
    return {
      status: "success",
      message: "Password updated. Other active sessions have been signed out for your protection.",
    };
  } catch {
    return {
      status: "error",
      message: "We could not update your password right now. Try again shortly.",
    };
  }
}

export async function changeEmailAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = changeEmailSchema.safeParse({
    email: String(formData.get("email") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter a valid email address.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  if (!getPublicSupabaseConfig()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { status: "error", message: "Sign in again to update your email address." };
    }

    const emailRedirectTo = `${getSiteUrl()}/auth/callback?type=email_change&next=${encodeURIComponent("/customer/security")}`;
    const { error } = await supabase.auth.updateUser(
      { email: parsed.data.email },
      { emailRedirectTo },
    );
    if (error) {
      return { status: "error", message: translateAuthError(error) };
    }

    return {
      status: "success",
      maskedEmail: maskEmail(parsed.data.email),
      message: `We sent a confirmation link to ${maskEmail(parsed.data.email)}. Your email updates only after you confirm it.`,
    };
  } catch {
    return {
      status: "error",
      message: "We could not start that email change right now. Try again shortly.",
    };
  }
}

export async function signInWithOAuthAction(formData: FormData): Promise<void> {
  const rawProvider = String(formData.get("provider") ?? "");
  const rawNext = String(formData.get("next") ?? "");
  const next = safeNextPath(rawNext, "");

  if (rawProvider !== "google" && rawProvider !== "github") {
    redirect("/login?error=provider");
  }

  const provider: SupportedOAuthProvider = rawProvider;
  if (!isOAuthProviderEnabled(provider) || !getPublicSupabaseConfig()) {
    redirect("/login?error=provider");
  }

  let targetUrl: string | null = null;
  try {
    const supabase = await createClient();
    const redirectTo = `${getSiteUrl()}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}`;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo },
    });

    if (error || !data?.url) {
      redirect("/login?error=oauth");
    }
    targetUrl = data.url;
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/login?error=oauth");
  }

  if (!targetUrl) {
    redirect("/login?error=oauth");
  }
  redirect(targetUrl);
}

export async function signOutAction(): Promise<void> {
  if (getPublicSupabaseConfig()) {
    try {
      const supabase = await createClient();
      await supabase.auth.signOut();
    } catch {
      // Send the visitor back to the homepage even if sign-out fails remotely.
    }
  }

  redirect("/");
}
