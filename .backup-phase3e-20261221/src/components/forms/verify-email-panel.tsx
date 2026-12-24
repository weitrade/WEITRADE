"use client";

import { Clock, MailCheck, RefreshCw, ShieldAlert } from "lucide-react";
import { useActionState, useEffect, useState } from "react";

import { resendVerificationAction } from "@/lib/auth/actions";
import { initialAuthFormState } from "@/lib/auth/form-state";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";

interface VerifyEmailPanelProps {
  configured: boolean;
  initialEmail: string;
  maskedEmail: string;
  status: "pending" | "verified" | "expired" | "invalid";
  nextPath: string;
}

export function VerifyEmailPanel({
  configured,
  initialEmail,
  maskedEmail,
  status,
  nextPath,
}: VerifyEmailPanelProps) {
  const [state, formAction] = useActionState(resendVerificationAction, initialAuthFormState);
  const [cooldown, setCooldown] = useState<{ forState: typeof state; seconds: number }>({
    forState: state,
    seconds: state.cooldownSeconds ?? 0,
  });

  const activeCooldown =
    cooldown.forState === state ? cooldown.seconds : (state.cooldownSeconds ?? 0);

  useEffect(() => {
    if (activeCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((current) => {
        const base = current.forState === state ? current.seconds : (state.cooldownSeconds ?? 0);
        return { forState: state, seconds: Math.max(0, base - 1) };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCooldown, state]);

  if (status === "verified") {
    return (
      <div className="rounded-card border border-brand-200 bg-brand-50 p-6 text-center sm:p-8">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-white text-brand-700 shadow-soft ring-1 ring-inset ring-brand-100">
          <MailCheck aria-hidden="true" className="size-6" />
        </span>
        <h2 className="mt-4 font-display text-2xl font-bold tracking-[-0.03em] text-brand-900">
          Email confirmed
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-brand-900/80">
          Your email address is verified and your Weitrade account is ready to use.
        </p>
        <div className="mt-6 flex flex-col items-center gap-3">
          <ButtonLink href={nextPath || "/customer/dashboard"} size="lg" className="min-w-48">
            Continue to Weitrade
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {status === "expired" ? (
        <Alert variant="warning" title="Verification link expired">
          <p className="flex items-start gap-2">
            <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>
              Your confirmation link expired. Verification links are valid for a
              short time to keep your account safe. Request a new link below.
            </span>
          </p>
        </Alert>
      ) : status === "invalid" ? (
        <Alert variant="error" title="Verification link could not be used">
          <p className="flex items-start gap-2">
            <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>
              That link may have already been used or copied incompletely. Request
              a fresh confirmation email below.
            </span>
          </p>
        </Alert>
      ) : (
        <Alert variant="info" title="Confirmation pending">
          We sent a verification link to <strong>{maskedEmail}</strong>. Open the
          email to activate your account.
        </Alert>
      )}

      {state.status === "error" && state.message ? (
        <Alert variant="error">{state.message}</Alert>
      ) : null}

      {state.status === "success" && state.message ? (
        <Alert variant="success" title="Verification email sent">
          {state.message}
        </Alert>
      ) : null}

      <form action={formAction} noValidate className="space-y-4">
        <Field
          htmlFor="verify-email-input"
          label="Email address"
          error={state.fieldErrors?.email}
          hint="Resending is limited to once every 60 seconds."
        >
          <Input
            id="verify-email-input"
            name="email"
            type="email"
            defaultValue={initialEmail}
            placeholder="you@example.com"
            required
            disabled={!configured}
          />
        </Field>

        <SubmitButton
          disabled={!configured || activeCooldown > 0}
          pendingText="Sending…"
          size="lg"
          className="w-full"
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          {activeCooldown > 0
            ? `Resend available in ${activeCooldown}s`
            : "Resend verification email"}
        </SubmitButton>
      </form>

      <div className="border-t border-line pt-4 text-center text-sm text-muted">
        Already confirmed?{" "}
        <ButtonLink href="/login" variant="ghost" size="sm">
          Sign in
        </ButtonLink>
      </div>
    </div>
  );
}
