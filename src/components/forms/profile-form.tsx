"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { useActionState } from "react";

import { updateProfileAction } from "@/lib/account/actions";
import { initialProfileFormState } from "@/lib/auth/form-state";
import { Alert } from "@/components/ui/alert";
import { Field, Input, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";

interface ProfileFormProps {
  email: string;
  defaultFullName: string;
  defaultPhone: string;
  defaultBio: string;
}

export function ProfileForm({
  email,
  defaultFullName,
  defaultPhone,
  defaultBio,
}: ProfileFormProps) {
  const localize = translator(useLocale());

  const [state, formAction] = useActionState(
    updateProfileAction,
    initialProfileFormState,
  );
  const fieldErrors = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className="space-y-5">
      {state.status === "success" && state.message ? (
        <Alert variant="success">{localize(state.message)}</Alert>
      ) : null}

      {state.status === "error" && state.message ? (
        <Alert variant="error">{localize(state.message)}</Alert>
      ) : null}

      <Field
        htmlFor="profile-email"
        label={localize("Email address")}
        hint={localize(
          "To update your sign-in email, use Security & sign-in settings.",
        )}
      >
        <Input
          id="profile-email"
          name="email"
          type="email"
          value={email}
          readOnly
          disabled
          aria-describedby="profile-email-hint"
        />
      </Field>

      <Field
        htmlFor="profile-name"
        label={localize("Full name")}
        error={fieldErrors.fullName}
      >
        <Input
          id="profile-name"
          name="fullName"
          type="text"
          autoComplete="name"
          defaultValue={defaultFullName}
          placeholder={localize("Your full name")}
          required
          aria-invalid={fieldErrors.fullName ? true : undefined}
          aria-describedby={
            fieldErrors.fullName ? "profile-name-error" : undefined
          }
        />
      </Field>

      <Field
        htmlFor="profile-phone"
        label={localize("Phone number")}
        optional
        error={fieldErrors.phone}
        hint={
          fieldErrors.phone
            ? undefined
            : localize(
                "Include the country code, for example +250 788 000 000.",
              )
        }
      >
        <Input
          id="profile-phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          defaultValue={defaultPhone}
          placeholder={localize("+250 7XX XXX XXX")}
          aria-invalid={fieldErrors.phone ? true : undefined}
          aria-describedby={
            fieldErrors.phone ? "profile-phone-error" : "profile-phone-hint"
          }
        />
      </Field>

      <Field
        htmlFor="profile-bio"
        label={localize("Short bio")}
        optional
        error={fieldErrors.bio}
        hint={
          fieldErrors.bio
            ? undefined
            : localize("A short note about you. Keep it under 500 characters.")
        }
      >
        <Textarea
          id="profile-bio"
          name="bio"
          defaultValue={defaultBio}
          placeholder={localize(
            "Tell sellers and the marketplace a little about yourself.",
          )}
          maxLength={500}
          aria-invalid={fieldErrors.bio ? true : undefined}
          aria-describedby={
            fieldErrors.bio ? "profile-bio-error" : "profile-bio-hint"
          }
        />
      </Field>

      <div className="flex items-center justify-end border-t border-line pt-5">
        <SubmitButton pendingText="Saving changes…">
          {localize("Save changes")}
        </SubmitButton>
      </div>
    </form>
  );
}
