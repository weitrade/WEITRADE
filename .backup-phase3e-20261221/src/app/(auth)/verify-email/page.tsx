import type { Metadata } from "next";

import { AuthAside } from "@/components/auth/auth-aside";
import { VerifyEmailPanel } from "@/components/forms/verify-email-panel";
import { maskEmail } from "@/lib/auth/mfa";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { safeNextPath } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Verify email",
  description: "Confirm your email address to activate your Weitrade account.",
};

interface VerifyEmailPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function VerifyEmailPage({ searchParams }: VerifyEmailPageProps) {
  const params = await searchParams;
  const rawEmail = typeof params.email === "string" ? params.email.trim().slice(0, 254) : "";
  const rawStatus = typeof params.status === "string" ? params.status : "pending";
  const status =
    rawStatus === "verified" || rawStatus === "expired" || rawStatus === "invalid"
      ? rawStatus
      : "pending";
  const nextPath = safeNextPath(
    typeof params.next === "string" ? params.next : "",
    "/customer/dashboard",
  );
  const configured = isSupabaseConfigured();

  return (
    <div className="grid w-full max-w-5xl overflow-hidden rounded-panel border border-line bg-surface shadow-lift lg:grid-cols-[1.05fr_0.95fr]">
      <div className="p-6 sm:p-10 lg:p-12">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-700">
          Email verification
        </p>
        <h1 className="mt-2.5 font-display text-[2rem] font-extrabold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[2.35rem]">
          {status === "verified"
            ? "You are all set"
            : status === "expired"
              ? "Link expired"
              : status === "invalid"
                ? "Link not valid"
                : "Confirm your email"}
        </h1>
        <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-muted">
          We confirm every email address before unlocking seller applications or
          protected account actions.
        </p>

        <div className="mt-7">
          <VerifyEmailPanel
            configured={configured}
            initialEmail={rawEmail}
            maskedEmail={maskEmail(rawEmail)}
            status={status}
            nextPath={nextPath}
          />
        </div>
      </div>

      <AuthAside variant="register" />
    </div>
  );
}
