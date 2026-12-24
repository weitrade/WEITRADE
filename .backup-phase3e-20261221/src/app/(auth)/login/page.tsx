import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthAside } from "@/components/auth/auth-aside";
import { LoginForm } from "@/components/forms/login-form";
import { getLoginUrlErrorMessage } from "@/lib/auth/errors";
import { getConfiguredOAuthProviders } from "@/lib/auth/providers";
import { getHomePathForRoles } from "@/lib/auth/roles";
import { getAuthContext } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { safeNextPath } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Log in",
  description: "Sign in to your Weitrade customer, seller or admin workspace.",
};

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : "";
  const next = safeNextPath(rawNext, "");
  const errorCode = typeof params.error === "string" ? params.error : undefined;
  const initialError = getLoginUrlErrorMessage(errorCode);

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
          Welcome back
        </p>
        <h1 className="mt-2.5 font-display text-[2rem] font-extrabold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[2.35rem]">
          Log in to your account
        </h1>
        <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-muted">
          One secure account for shopping, selling and managing your workspace.
        </p>

        <div className="mt-7">
          <LoginForm
            configured={configured}
            next={next}
            initialError={initialError}
            providers={providers}
          />
        </div>

        <div className="mt-6 border-t border-line pt-5 text-center text-xs leading-relaxed text-muted">
          Want to open a shop?{" "}
          <Link
            href="/seller/onboarding"
            className="font-semibold text-brand-700 underline-offset-4 hover:underline"
          >
            See how selling works
          </Link>
          .
        </div>
      </div>

      <AuthAside variant="login" />
    </div>
  );
}
