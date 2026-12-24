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
    title: translated("Create account"),
    description: translated(
      "Create one Weitrade account for shopping and selling on an international marketplace.",
    ),
  };
}

interface RegisterPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Legacy sign-up entry point. Clerk owns the sign-up flow. */
export default async function RegisterPage({
  searchParams,
}: RegisterPageProps) {
  const params = await searchParams;
  const next = safeNextPath(
    typeof params.next === "string" ? params.next : "",
    "",
  );
  const intent = params.intent === "seller" ? "seller" : "customer";

  const auth = await getAuthContext();
  if (auth) {
    redirect(next || getHomePathForRoles(auth.roles));
  }

  const target = next || (intent === "seller" ? "/seller/onboarding" : "");
  const redirectUrl = target
    ? `/post-auth?next=${encodeURIComponent(target)}`
    : "/post-auth";
  redirect(`/sign-up?redirect_url=${encodeURIComponent(redirectUrl)}`);
}
