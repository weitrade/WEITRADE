"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";

import { forgotPasswordAction } from "@/lib/auth/actions";
import { initialAuthFormState } from "@/lib/auth/form-state";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";

export function ForgotPasswordForm({ configured }: { configured: boolean }) {
  const [state, formAction] = useActionState(forgotPasswordAction, initialAuthFormState);
  const fieldErrors = state.fieldErrors ?? {};

  if (state.status === "success") {
    return (
      <div className="rounded-card border border-brand-200 bg-brand-50 p-6 text-center sm:p-8">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-white text-brand-700 shadow-soft ring-1 ring-inset ring-brand-100">
          <MailCheck aria-hidden="true" className="size-6" />
        </span>
        <h2 className="mt-4 font-display text-2xl font-bold tracking-[-0.03em] text-brand-900">
          Check your email
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-brand-900/80">
          {state.message}
        </p>
        <div className="mt-5">
          <ButtonLink href="/login">Back to sign in</ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-5">
      {state.status === "error" && state.message ? (
        <Alert variant="error">{state.message}</Alert>
      ) : null}

      {!configured ? (
        <Alert variant="warning" title="Password reset is temporarily unavailable">
          We are finishing account setup right now. Please try again shortly.
        </Alert>
      ) : null}

      <Field
        htmlFor="forgot-email"
        label="Email address"
        error={fieldErrors.email}
        hint="We will send reset instructions if an account matches this email."
      >
        <Input
          id="forgot-email"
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
        Send reset link
      </SubmitButton>

      <p className="text-center text-sm text-muted">
        Remembered your password?{" "}
        <Link
          href="/login"
          className="font-semibold text-brand-700 underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
