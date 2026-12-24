"use client";

import { Mail, Sparkles } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";

import { loginAction, signInWithMagicLinkAction } from "@/lib/auth/actions";
import { initialAuthFormState } from "@/lib/auth/form-state";
import type { OAuthProviderOption } from "@/lib/auth/providers";
import { Alert } from "@/components/ui/alert";
import { Field, Input } from "@/components/ui/input";
import { OAuthButtons } from "@/components/forms/oauth-buttons";
import { PasswordInput } from "@/components/forms/password-input";
import { SubmitButton } from "@/components/forms/submit-button";

interface LoginFormProps {
  configured: boolean;
  next: string;
  initialError: string | null;
  providers: OAuthProviderOption[];
}

export function LoginForm({ configured, next, initialError, providers }: LoginFormProps) {
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [passwordState, passwordAction] = useActionState(loginAction, initialAuthFormState);
  const [magicState, magicAction] = useActionState(signInWithMagicLinkAction, initialAuthFormState);

  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : "/register";

  if (mode === "magic") {
    const fieldErrors = magicState.fieldErrors ?? {};
    return (
      <div className="space-y-5">
        <OAuthButtons providers={providers} next={next} disabled={!configured} />

        <form action={magicAction} noValidate className="space-y-5">
          {magicState.status === "error" && magicState.message ? (
            <Alert variant="error">{magicState.message}</Alert>
          ) : null}
          {magicState.status === "success" && magicState.message ? (
            <Alert variant="success" title="Check your inbox">
              {magicState.message}
            </Alert>
          ) : null}

          {!configured ? (
            <Alert variant="warning" title="Sign-in is temporarily unavailable">
              We are finishing account setup right now. Please try again shortly.
            </Alert>
          ) : null}

          <input type="hidden" name="next" value={next} />

          <Field
            htmlFor="magic-email"
            label="Email address"
            error={fieldErrors.email}
            hint="We will email you a one-time sign-in link."
          >
            <Input
              id="magic-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              disabled={!configured}
            />
          </Field>

          <SubmitButton
            disabled={!configured}
            pendingText="Sending link…"
            size="lg"
            className="w-full"
          >
            <Sparkles aria-hidden="true" className="size-4" />
            Email me a sign-in link
          </SubmitButton>

          <button
            type="button"
            onClick={() => setMode("password")}
            className="flex w-full items-center justify-center gap-1.5 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
          >
            <Mail aria-hidden="true" className="size-4" />
            Sign in with a password instead
          </button>
        </form>
      </div>
    );
  }

  const fieldErrors = passwordState.fieldErrors ?? {};

  return (
    <div className="space-y-5">
      <OAuthButtons providers={providers} next={next} disabled={!configured} />

      <form action={passwordAction} noValidate className="space-y-5">
        {initialError && passwordState.status === "idle" ? (
          <Alert variant="error">{initialError}</Alert>
        ) : null}

        {passwordState.status === "error" && passwordState.message ? (
          <Alert variant="error">
            <p>{passwordState.message}</p>
            {passwordState.email ? (
              <p className="mt-2">
                <Link
                  href={`/verify-email?email=${encodeURIComponent(passwordState.email)}`}
                  className="font-semibold underline underline-offset-4"
                >
                  Resend verification email
                </Link>
              </p>
            ) : null}
          </Alert>
        ) : null}

        {!configured ? (
          <Alert variant="warning" title="Sign-in is temporarily unavailable">
            We are finishing account setup right now. Please try again shortly.
          </Alert>
        ) : null}

        <input type="hidden" name="next" value={next} />

        <Field htmlFor="login-email" label="Email address" error={fieldErrors.email}>
          <Input
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            disabled={!configured}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
          />
        </Field>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="login-password" className="text-[0.8125rem] font-semibold text-ink-soft">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-brand-700 underline-offset-4 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="login-password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            disabled={!configured}
            aria-invalid={fieldErrors.password ? true : undefined}
            aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
          />
          {fieldErrors.password ? (
            <p id="login-password-error" role="alert" className="text-xs font-medium text-danger-700">
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <SubmitButton
          disabled={!configured}
          pendingText="Signing in…"
          size="lg"
          className="w-full"
        >
          Sign in
        </SubmitButton>

        <button
          type="button"
          onClick={() => setMode("magic")}
          className="flex w-full items-center justify-center gap-1.5 text-xs font-semibold text-muted underline-offset-4 transition-colors hover:text-brand-700 hover:underline"
        >
          <Sparkles aria-hidden="true" className="size-3.5" />
          Sign in with a one-time email link
        </button>

        <p className="text-center text-sm text-muted">
          New to Weitrade?{" "}
          <Link
            href={registerHref}
            className="font-semibold text-brand-700 underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </form>
    </div>
  );
}
