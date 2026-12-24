import type { Metadata } from "next";

import { AuthAside } from "@/components/auth/auth-aside";
import { ResetPasswordForm } from "@/components/forms/reset-password-form";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { getAuthContext } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Set a new password for your Weitrade account.",
};

export default async function ResetPasswordPage() {
  const configured = isSupabaseConfigured();
  const auth = configured ? await getAuthContext() : null;

  return (
    <div className="grid w-full max-w-5xl overflow-hidden rounded-panel border border-line bg-surface shadow-lift lg:grid-cols-[1.05fr_0.95fr]">
      <div className="p-6 sm:p-10 lg:p-12">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-700">
          Account security
        </p>
        <h1 className="mt-2.5 font-display text-[2rem] font-extrabold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[2.35rem]">
          Choose a new password
        </h1>
        <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-muted">
          Updating your password signs out your other active devices to keep your
          account safe.
        </p>

        <div className="mt-7">
          {auth ? (
            <ResetPasswordForm configured={configured} />
          ) : (
            <div className="space-y-4">
              <Alert variant="warning" title="Reset link expired or missing">
                Open the newest password reset link from your email, or request a
                fresh one to continue.
              </Alert>
              <ButtonLink href="/forgot-password" className="w-full" size="lg">
                Request a new reset link
              </ButtonLink>
            </div>
          )}
        </div>
      </div>

      <AuthAside variant="login" />
    </div>
  );
}
