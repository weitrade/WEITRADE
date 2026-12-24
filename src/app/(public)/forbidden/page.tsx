import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import type { Metadata } from "next";

import { getHomePathForRoles } from "@/lib/auth/roles";
import { getAuthContext } from "@/lib/auth/session";
import { MarketHills } from "@/components/auth/auth-aside";
import { ButtonLink } from "@/components/ui/button";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Access denied"),
    robots: { index: false, follow: false },
  };
}

export default async function ForbiddenPage() {
  const localize = translator(await getLocale());

  const auth = await getAuthContext();
  const homeHref = auth ? getHomePathForRoles(auth.roles) : "/login";

  return (
    <section className="container-page py-10 sm:py-16">
      <div className="mx-auto grid max-w-5xl items-center overflow-hidden rounded-panel border border-line bg-white shadow-soft lg:grid-cols-[.8fr_1.2fr]">
        <div className="flex h-full flex-col justify-between bg-brand-950 pt-7 text-gold-300">
          <p className="mb-6 flex items-center gap-3 px-7 text-sm font-semibold">
            <LockKeyhole size={21} />
            {localize("403 · Access denied")}
          </p>
          <div className="hidden lg:block">
            <MarketHills />
          </div>
        </div>
        <div className="p-6 sm:p-10">
          <h1 className="mt-4 max-w-2xl font-display text-[2rem] font-extrabold leading-[1.08] tracking-[-0.04em] text-ink sm:text-4xl">
            {localize("Workspace access required")}
          </h1>
          <p className="mt-4 max-w-xl text-[0.9375rem] leading-relaxed text-muted sm:text-base">
            {auth
              ? localize(
                  "Your account does not have the role required for that area. If you think this is a mistake, ask a marketplace administrator to review your access.",
                )
              : localize(
                  "Sign in with an account that has access, or return to the homepage.",
                )}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <ButtonLink href={homeHref}>
              {auth ? localize("Go to my workspace") : localize("Sign in")}
            </ButtonLink>
            <ButtonLink href="/" variant="secondary">
              <ArrowLeft aria-hidden="true" className="size-4" />
              {localize("Back to homepage")}
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
