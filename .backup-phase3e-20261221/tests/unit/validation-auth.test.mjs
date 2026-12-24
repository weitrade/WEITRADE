import assert from "node:assert/strict";
import test from "node:test";

import {
  RESEND_COOLDOWN_SECONDS,
  changeEmailSchema,
  evaluatePasswordStrength,
  forgotPasswordSchema,
  getRemainingCooldownSeconds,
  loginSchema,
  magicLinkSchema,
  profileSchema,
  registerSchema,
  resetPasswordSchema,
  toFieldErrors,
} from "../../src/lib/validation/auth.ts";

test("registerSchema accepts a strong registration and normalises email", () => {
  const parsed = registerSchema.safeParse({
    fullName: "  Aline Uwase  ",
    email: "  Aline@Example.RW ",
    password: "secret123",
    confirmPassword: "secret123",
    termsAccepted: "on",
    next: "",
  });

  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  assert.equal(parsed.data.fullName, "Aline Uwase");
  assert.equal(parsed.data.email, "aline@example.rw");
  assert.equal(parsed.data.password, "secret123");
  assert.equal(parsed.data.termsAccepted, true);
});

test("registerSchema requires matching passwords, terms acceptance and a strong password", () => {
  const base = {
    fullName: "Aline Uwase",
    email: "aline@example.rw",
    password: "secret123",
    confirmPassword: "secret123",
    termsAccepted: "on",
    next: "",
  };

  const missingTerms = registerSchema.safeParse({ ...base, termsAccepted: "" });
  assert.equal(missingTerms.success, false);
  if (!missingTerms.success) {
    assert.ok(missingTerms.error.issues.some((issue) => issue.path[0] === "termsAccepted"));
  }

  const mismatch = registerSchema.safeParse({ ...base, confirmPassword: "secret124" });
  assert.equal(mismatch.success, false);
  if (!mismatch.success) {
    assert.ok(mismatch.error.issues.some((issue) => issue.path[0] === "confirmPassword"));
  }

  for (const password of ["short1", "allletters", "12345678", "a".repeat(73)]) {
    const result = registerSchema.safeParse({
      ...base,
      password,
      confirmPassword: password,
    });
    assert.equal(result.success, false, `${password} should be rejected`);
  }

  const weakName = registerSchema.safeParse({ ...base, fullName: "A" });
  assert.equal(weakName.success, false);
});

test("loginSchema validates email and password presence", () => {
  const valid = loginSchema.safeParse({
    email: "aline@example.rw",
    password: "secret123",
    next: "/seller/shops",
  });
  assert.equal(valid.success, true);

  const missingPassword = loginSchema.safeParse({ email: "aline@example.rw", password: "" });
  assert.equal(missingPassword.success, false);

  const invalidEmail = loginSchema.safeParse({ email: "not-an-email", password: "x" });
  assert.equal(invalidEmail.success, false);

  const longPassword = loginSchema.safeParse({
    email: "aline@example.rw",
    password: "a".repeat(73),
  });
  assert.equal(longPassword.success, false);
});

test("profileSchema trims optional fields and rejects invalid phone numbers", () => {
  const parsed = profileSchema.safeParse({
    fullName: "  Aline Uwase ",
    phone: "  +250 788 000 000 ",
    bio: "  Kigali shopper  ",
  });
  assert.equal(parsed.success, true);
  if (!parsed.success) return;
  assert.equal(parsed.data.fullName, "Aline Uwase");
  assert.equal(parsed.data.phone, "+250 788 000 000");
  assert.equal(parsed.data.bio, "Kigali shopper");

  const empty = profileSchema.safeParse({ fullName: "Aline Uwase", phone: "", bio: "" });
  assert.equal(empty.success, true);
  if (empty.success) {
    assert.equal(empty.data.phone, null);
    assert.equal(empty.data.bio, null);
  }

  assert.equal(
    profileSchema.safeParse({ fullName: "Aline Uwase", phone: "abc", bio: "" }).success,
    false,
  );
  assert.equal(
    profileSchema.safeParse({ fullName: "Aline Uwase", phone: "", bio: "x".repeat(501) })
      .success,
    false,
  );
});

test("toFieldErrors keeps the first error for each field", () => {
  const parsed = registerSchema.safeParse({
    fullName: "",
    email: "bad",
    password: "short",
    confirmPassword: "different",
    next: "",
  });
  assert.equal(parsed.success, false);
  if (parsed.success) return;

  const errors = toFieldErrors(parsed.error);
  assert.equal(errors.fullName, "Enter your full name.");
  assert.equal(errors.email, "Enter a valid email address.");
  assert.equal(typeof errors.password, "string");
  assert.equal(typeof errors.confirmPassword, "string");
  assert.equal("next" in errors, false);
});

test("forgot, reset, magic-link and email-change schemas validate safely", () => {
  assert.equal(forgotPasswordSchema.safeParse({ email: " USER@Example.RW " }).success, true);
  assert.equal(forgotPasswordSchema.safeParse({ email: "invalid" }).success, false);

  assert.equal(magicLinkSchema.safeParse({ email: "user@example.rw", next: "/search" }).success, true);
  assert.equal(changeEmailSchema.safeParse({ email: "new@example.rw" }).success, true);

  assert.equal(
    resetPasswordSchema.safeParse({ password: "newPassword1", confirmPassword: "newPassword1" }).success,
    true,
  );
  assert.equal(
    resetPasswordSchema.safeParse({ password: "newPassword1", confirmPassword: "mismatch1" }).success,
    false,
  );
});

test("password strength meter and resend cooldown behave as expected", () => {
  assert.equal(evaluatePasswordStrength("abc").score, 1);
  assert.equal(evaluatePasswordStrength("StrongPass9!").score, 4);

  const now = 1_700_000_000_000;
  assert.equal(getRemainingCooldownSeconds(null, now), 0);
  assert.equal(getRemainingCooldownSeconds(now - 10_000, now), RESEND_COOLDOWN_SECONDS - 10);
  assert.equal(getRemainingCooldownSeconds(now - 120_000, now), 0);
  assert.equal(getRemainingCooldownSeconds(now + 5_000, now), RESEND_COOLDOWN_SECONDS);
});
