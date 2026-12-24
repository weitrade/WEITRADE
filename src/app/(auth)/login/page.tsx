import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getHomePathForRoles } from "@/lib/auth/roles";
import { getAuthContext } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Log in"),
    description: translated(
      "Sign in to your Weitrade customer, seller or admin workspace.",
    ),
  };
}

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Legacy login entry point. Clerk's hosted sign-in component owns the flow;
 * keep the old URL working and carry the safe next path through.
 */
export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = safeNextPath(
    typeof params.next === "string" ? params.next : "",
    "",
  );

  const auth = await getAuthContext();
  if (auth) {
    redirect(next || getHomePathForRoles(auth.roles));
  }

  const redirectUrl = next
    ? `/post-auth?next=${encodeURIComponent(next)}`
    : "/post-auth";
  redirect(`/sign-in?redirect_url=${encodeURIComponent(redirectUrl)}`);
}
