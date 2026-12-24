"use client";

import { CheckCircle2 } from "lucide-react";
import { useActionState, useState } from "react";

import { resetPasswordAction } from "@/lib/auth/actions";
import { initialAuthFormState } from "@/lib/auth/form-state";
import { evaluatePasswordStrength } from "@/lib/validation/auth";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { PasswordInput } from "@/components/forms/password-input";
import { SubmitButton } from "@/components/forms/submit-button";
import { cn } from "@/lib/utils";

const STRENGTH_COLORS = [
  "bg-line",
  "bg-danger-500",
  "bg-warning-500",
  "bg-brand-400",
  "bg-brand-700",
] as const;

export function ResetPasswordForm({ configured }: { configured: boolean }) {
  const [state, formAction] = useActionState(resetPasswordAction, initialAuthFormState);
  const [passwordValue, setPasswordValue] = useState("");
  const fieldErrors = state.fieldErrors ?? {};
  const strength = evaluatePasswordStrength(passwordValue);

  if (state.status === "success") {
    return (
      <div className="rounded-card border border-brand-200 bg-brand-50 p-6 text-center sm:p-8">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-white text-brand-700 shadow-soft ring-1 ring-inset ring-brand-100">
          <CheckCircle2 aria-hidden="true" className="size-6" />
        </span>
        <h2 className="mt-4 font-display text-2xl font-bold tracking-[-0.03em] text-brand-900">
          Password updated
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-brand-900/80">
          {state.message}
        </p>
        <div className="mt-5">
          <ButtonLink href="/customer/dashboard">Continue to my account</ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-5">
      {state.status === "error" && state.message ? (
        <Alert variant="error">{state.message}</Alert>
      ) : null}

      <div className="space-y-2">
        <Field
          htmlFor="reset-password"
          label="New password"
          error={fieldErrors.password}
          hint="At least 8 characters with a letter and a number."
        >
          <PasswordInput
            id="reset-password"
            name="password"
            autoComplete="new-password"
            placeholder="Create a new password"
            required
            disabled={!configured}
            value={passwordValue}
            onChange={(event) => setPasswordValue(event.target.value)}
          />
        </Field>
        {passwordValue ? (
          <div className="space-y-1">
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
              Strength: <span className="text-ink-soft">{strength.label}</span>
            </p>
          </div>
        ) : null}
      </div>

      <Field
        htmlFor="reset-confirm"
        label="Confirm new password"
        error={fieldErrors.confirmPassword}
      >
        <PasswordInput
          id="reset-confirm"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Repeat your new password"
          required
          disabled={!configured}
        />
      </Field>

      <SubmitButton
        disabled={!configured}
        pendingText="Updating password…"
        size="lg"
        className="w-full"
      >
        Update password
      </SubmitButton>
    </form>
  );
}
