"use client";

import { useActionState, useState } from "react";

import { changeEmailAction, changePasswordAction } from "@/lib/auth/actions";
import { initialAuthFormState } from "@/lib/auth/form-state";
import { evaluatePasswordStrength } from "@/lib/validation/auth";
import { Alert } from "@/components/ui/alert";
import { Field, Input } from "@/components/ui/input";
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

export function ChangePasswordForm() {
  const [state, formAction] = useActionState(changePasswordAction, initialAuthFormState);
  const [passwordValue, setPasswordValue] = useState("");
  const strength = evaluatePasswordStrength(passwordValue);

  return (
    <form action={formAction} noValidate className="space-y-4">
      {state.status === "error" && state.message ? (
        <Alert variant="error">{state.message}</Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert variant="success">{state.message}</Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Field
            htmlFor="change-password"
            label="New password"
            error={state.fieldErrors?.password}
            hint="At least 8 characters with a letter and a number."
          >
            <PasswordInput
              id="change-password"
              name="password"
              autoComplete="new-password"
              placeholder="New password"
              value={passwordValue}
              onChange={(event) => setPasswordValue(event.target.value)}
            />
          </Field>
          {passwordValue ? (
            <div className="flex items-center gap-2">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3, 4].map((level) => (
                  <span
                    key={level}
                    className={cn(
                      "h-1.5 flex-1 rounded-full",
                      strength.score >= level ? STRENGTH_COLORS[strength.score] : "bg-line",
                    )}
                  />
                ))}
              </div>
              <span className="text-[0.6875rem] font-medium text-muted">{strength.label}</span>
            </div>
          ) : null}
        </div>

        <Field
          htmlFor="change-password-confirm"
          label="Confirm new password"
          error={state.fieldErrors?.confirmPassword}
        >
          <PasswordInput
            id="change-password-confirm"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Repeat new password"
          />
        </Field>
      </div>

      <SubmitButton pendingText="Updating password…">Update password</SubmitButton>
    </form>
  );
}

export function ChangeEmailForm({ currentEmail }: { currentEmail: string }) {
  const [state, formAction] = useActionState(changeEmailAction, initialAuthFormState);

  return (
    <form action={formAction} noValidate className="space-y-4">
      {state.status === "error" && state.message ? (
        <Alert variant="error">{state.message}</Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert variant="success">{state.message}</Alert>
      ) : null}

      <Field
        htmlFor="change-email"
        label="New email address"
        error={state.fieldErrors?.email}
        hint={`Current email: ${currentEmail}. We send a confirmation link before updating.`}
      >
        <Input
          id="change-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="new-email@example.com"
        />
      </Field>

      <SubmitButton variant="secondary" pendingText="Sending confirmation…">
        Send confirmation link
      </SubmitButton>
    </form>
  );
}
