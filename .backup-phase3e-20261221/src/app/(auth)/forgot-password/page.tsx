import type { Metadata } from "next";

import { AuthAside } from "@/components/auth/auth-aside";
import { ForgotPasswordForm } from "@/components/forms/forgot-password-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a secure link to reset your Weitrade account password.",
};

export default function ForgotPasswordPage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="grid w-full max-w-5xl overflow-hidden rounded-panel border border-line bg-surface shadow-lift lg:grid-cols-[1.05fr_0.95fr]">
      <div className="p-6 sm:p-10 lg:p-12">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-700">
          Account recovery
        </p>
        <h1 className="mt-2.5 font-display text-[2rem] font-extrabold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[2.35rem]">
          Reset your password
        </h1>
        <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-muted">
          Enter the email linked to your Weitrade account and we will send a
          short-lived link so you can choose a new password.
        </p>
        <div className="mt-7">
          <ForgotPasswordForm configured={configured} />
        </div>
      </div>

      <AuthAside variant="login" />
    </div>
  );
}
