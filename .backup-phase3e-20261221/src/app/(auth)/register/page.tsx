import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthAside } from "@/components/auth/auth-aside";
import { RegisterForm } from "@/components/forms/register-form";
import { getConfiguredOAuthProviders } from "@/lib/auth/providers";
import { getHomePathForRoles } from "@/lib/auth/roles";
import { getAuthContext } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { safeNextPath } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Create account",
  description:
    "Create one Weitrade account for shopping and selling on Rwanda's multi-vendor marketplace.",
};

interface RegisterPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : "";
  const next = safeNextPath(rawNext, "");
  const intent = params.intent === "seller" ? "seller" : "customer";

  const auth = await getAuthContext();
  if (auth) {
    redirect(next || getHomePathForRoles(auth.roles));
  }

  const configured = isSupabaseConfigured();
  const providers = getConfiguredOAuthProviders();

  return (
    <div className="grid w-full max-w-5xl overflow-hidden rounded-panel border border-line bg-surface shadow-lift lg:grid-cols-[1.05fr_0.95fr]">
      <div className="p-6 sm:p-10 lg:p-12">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-700">
          {intent === "seller" ? "Become a seller" : "Join the marketplace"}
        </p>
        <h1 className="mt-2.5 font-display text-[2rem] font-extrabold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[2.35rem]">
          {intent === "seller" ? "Create your account" : "Create your Weitrade account"}
        </h1>
        <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-muted">
          {intent === "seller"
            ? "Set up your account now. After signing up you can apply to sell, build your storefront and track review on the seller onboarding page."
            : "Create one account for shopping today and selling when you are ready."}
        </p>

        <div className="mt-7">
          <RegisterForm
            configured={configured}
            next={next}
            intent={intent}
            providers={providers}
          />
        </div>

        {intent === "seller" ? (
          <p className="mt-6 border-t border-line pt-5 text-xs leading-relaxed text-muted">
            Good to know: you cannot make yourself an administrator or seller during
            sign-up. Those roles are granted only through a trusted review process.
          </p>
        ) : (
          <p className="mt-6 border-t border-line pt-5 text-center text-xs leading-relaxed text-muted">
            Planning to sell?{" "}
            <Link
              href="/seller/onboarding"
              className="font-semibold text-brand-700 underline-offset-4 hover:underline"
            >
              Explore seller onboarding
            </Link>
            .
          </p>
        )}
      </div>

      <AuthAside variant="register" />
    </div>
  );
}
