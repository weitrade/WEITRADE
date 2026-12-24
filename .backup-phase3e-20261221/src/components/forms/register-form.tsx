"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";

import { registerAction } from "@/lib/auth/actions";
import { initialAuthFormState } from "@/lib/auth/form-state";
import type { OAuthProviderOption } from "@/lib/auth/providers";
import { evaluatePasswordStrength } from "@/lib/validation/auth";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { OAuthButtons } from "@/components/forms/oauth-buttons";
import { PasswordInput } from "@/components/forms/password-input";
import { SubmitButton } from "@/components/forms/submit-button";
import { cn } from "@/lib/utils";

interface RegisterFormProps {
  configured: boolean;
  next: string;
  intent: "customer" | "seller";
  providers: OAuthProviderOption[];
}

const STRENGTH_COLORS = [
  "bg-line",
  "bg-danger-500",
  "bg-warning-500",
  "bg-brand-400",
  "bg-brand-700",
] as const;

export function RegisterForm({ configured, next, intent, providers }: RegisterFormProps) {
  const [state, formAction] = useActionState(registerAction, initialAuthFormState);
  const [passwordValue, setPasswordValue] = useState("");
  const fieldErrors = state.fieldErrors ?? {};
  const strength = evaluatePasswordStrength(passwordValue);

  const loginParams = new URLSearchParams();
  const loginTarget = next || (intent === "seller" ? "/seller/onboarding" : "");
  if (loginTarget) loginParams.set("next", loginTarget);
  const loginHref = loginParams.size > 0 ? `/login?${loginParams.toString()}` : "/login";

  if (state.status === "success") {
    const verifyHref = state.email
      ? `/verify-email?email=${encodeURIComponent(state.email)}`
      : "/verify-email";

    return (
      <div className="rounded-card border border-brand-200 bg-brand-50 p-6 text-center sm:p-8">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-white text-brand-700 shadow-soft ring-1 ring-inset ring-brand-100">
          <MailCheck aria-hidden="true" className="size-6" />
        </span>
        <h2 className="mt-4 font-display text-2xl font-bold tracking-[-0.03em] text-brand-900">
          Confirm your email
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-brand-900/80">
          {state.message}
        </p>
        <p className="mx-auto mt-3 max-w-sm text-xs leading-relaxed text-brand-900/65">
          Links expire within an hour. Check your spam folder if it does not arrive
          within a minute.
        </p>
        <div className="mt-5 flex flex-col items-center gap-3">
          <ButtonLink href={verifyHref} className="min-w-48">
            Manage verification email
          </ButtonLink>
          <Link
            href={loginHref}
            className="text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
          >
            Go to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <OAuthButtons providers={providers} next={loginTarget} disabled={!configured} />

      <form action={formAction} noValidate className="space-y-5">
        {state.status === "error" && state.message ? (
          <Alert variant="error">{state.message}</Alert>
        ) : null}

        {!configured ? (
          <Alert variant="warning" title="Sign-up is temporarily unavailable">
            We are finishing account setup right now. Please try again shortly.
          </Alert>
        ) : null}

        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="intent" value={intent} />

        <Field htmlFor="register-name" label="Full name" error={fieldErrors.fullName}>
          <Input
            id="register-name"
            name="fullName"
            type="text"
            autoComplete="name"
            placeholder="e.g. Aline Uwase"
            required
            disabled={!configured}
            aria-invalid={fieldErrors.fullName ? true : undefined}
            aria-describedby={fieldErrors.fullName ? "register-name-error" : undefined}
          />
        </Field>

        <Field htmlFor="register-email" label="Email address" error={fieldErrors.email}>
          <Input
            id="register-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            disabled={!configured}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Field
              htmlFor="register-password"
              label="Password"
              error={fieldErrors.password}
              hint={fieldErrors.password ? undefined : "At least 8 characters with a letter and a number."}
            >
              <PasswordInput
                id="register-password"
                name="password"
                autoComplete="new-password"
                placeholder="Create a password"
                required
                disabled={!configured}
                value={passwordValue}
                onChange={(event) => setPasswordValue(event.target.value)}
                aria-invalid={fieldErrors.password ? true : undefined}
                aria-describedby={
                  fieldErrors.password ? "register-password-error" : "register-password-hint"
                }
              />
            </Field>
            {passwordValue ? (
              <div className="space-y-1" aria-live="polite">
                <div className="flex gap-1">
                  {[1, 2, 3, 4].map((level) => (
                    <span
                      key={level}
                      className={cn(
                        "h-1.5 flex-1 rounded-full transition-colors",
                        strength.score >= level ? STRENGTH_COLORS[strength.score] : "bg-line",
                      )}
                    />
                  ))}
                </div>
                <p className="text-[0.6875rem] font-medium text-muted">
                  Password strength: <span className="text-ink-soft">{strength.label}</span>
                </p>
              </div>
            ) : null}
          </div>

          <Field
            htmlFor="register-confirm"
            label="Confirm password"
            error={fieldErrors.confirmPassword}
          >
            <PasswordInput
              id="register-confirm"
              name="confirmPassword"
              autoComplete="new-password"
              placeholder="Repeat password"
              required
              disabled={!configured}
              aria-invalid={fieldErrors.confirmPassword ? true : undefined}
              aria-describedby={
                fieldErrors.confirmPassword ? "register-confirm-error" : undefined
              }
            />
          </Field>
        </div>

        <div className="space-y-1.5">
          <label className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-soft">
            <input
              type="checkbox"
              name="termsAccepted"
              required
              disabled={!configured}
              aria-invalid={fieldErrors.termsAccepted ? true : undefined}
              className="mt-0.5 size-4 rounded border-line-strong accent-[var(--color-brand-700)]"
            />
            <span>
              I agree to follow Weitrade&apos;s marketplace rules and receive account
              verification emails.
            </span>
          </label>
          {fieldErrors.termsAccepted ? (
            <p role="alert" className="text-xs font-medium text-danger-700">
              {fieldErrors.termsAccepted}
            </p>
          ) : null}
        </div>

        <SubmitButton
          disabled={!configured}
          pendingText="Creating account…"
          size="lg"
          className="w-full"
        >
          Create account
        </SubmitButton>

        <p className="text-center text-sm text-muted">
          Already have an account?{" "}
          <Link
            href={loginHref}
            className="font-semibold text-brand-700 underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
