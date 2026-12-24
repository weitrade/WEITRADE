import { z } from "zod";

import type { ZodError } from "zod";

export const RESEND_COOLDOWN_SECONDS = 60;

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email is required.")
  .max(254, "Email is too long.")
  .email("Enter a valid email address.");

const passwordField = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use no more than 72 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/[0-9]/, "Include at least one number.");

export const loginSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(1, "Enter your password.")
    .max(72, "Password is too long."),
  next: z.string().max(2048).optional().default(""),
});

export const magicLinkSchema = z.object({
  email: emailField,
  next: z.string().max(2048).optional().default(""),
});

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Enter your full name.")
      .max(100, "Use no more than 100 characters."),
    email: emailField,
    password: passwordField,
    confirmPassword: z.string().min(1, "Confirm your password."),
    termsAccepted: z
      .string()
      .optional()
      .transform((value) => value === "on" || value === "true" || value === "1")
      .refine((value) => value === true, {
        message: "Accept the Weitrade terms to create your account.",
      }),
    next: z.string().max(2048).optional().default(""),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: emailField,
});

export const resetPasswordSchema = z
  .object({
    password: passwordField,
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = resetPasswordSchema;

export const changeEmailSchema = z.object({
  email: emailField,
});

export const resendVerificationSchema = z.object({
  email: emailField,
});

const optionalPhoneField = z
  .string()
  .trim()
  .max(24, "Use no more than 24 characters.")
  .refine(
    (value) => value === "" || /^[+0-9()\-\s]{7,24}$/.test(value),
    "Enter a valid phone number (7–24 digits, spaces or +).",
  )
  .transform((value) => (value === "" ? null : value));

const optionalBioField = z
  .string()
  .trim()
  .max(500, "Keep your bio under 500 characters.")
  .transform((value) => (value === "" ? null : value));

export const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(100, "Use no more than 100 characters."),
  phone: optionalPhoneField,
  bio: optionalBioField,
});

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Too weak" | "Weak" | "Fair" | "Good" | "Strong";
  hasMinLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
  hasSymbolOrCase: boolean;
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const hasMinLength = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbolOrCase =
    /[^A-Za-z0-9]/.test(password) || (/[a-z]/.test(password) && /[A-Z]/.test(password));
  const rawScore =
    Number(hasMinLength) +
    Number(hasLetter) +
    Number(hasNumber) +
    Number(hasSymbolOrCase && password.length >= 10);
  const score = Math.min(4, Math.max(0, rawScore)) as 0 | 1 | 2 | 3 | 4;
  const labels = ["Too weak", "Weak", "Fair", "Good", "Strong"] as const;
  return {
    score,
    label: labels[score],
    hasMinLength,
    hasLetter,
    hasNumber,
    hasSymbolOrCase,
  };
}

/** Check whether a resend cooldown window has elapsed. */
export function getRemainingCooldownSeconds(
  lastSentAtMs: number | null | undefined,
  nowMs: number = Date.now(),
  cooldownSeconds: number = RESEND_COOLDOWN_SECONDS,
): number {
  if (!lastSentAtMs || !Number.isFinite(lastSentAtMs)) return 0;
  const elapsedSeconds = Math.floor((nowMs - lastSentAtMs) / 1000);
  if (elapsedSeconds < 0) return cooldownSeconds;
  return Math.max(0, cooldownSeconds - elapsedSeconds);
}

/** Keep the first error for each form field, keyed by the field name. */
export function toFieldErrors<K extends string>(
  error: ZodError,
): Partial<Record<K, string>> {
  const fieldErrors: Partial<Record<K, string>> = {};

  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && fieldErrors[key as K] === undefined) {
      fieldErrors[key as K] = issue.message;
    }
  }

  return fieldErrors;
}
