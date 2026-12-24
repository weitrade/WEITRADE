import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import type { Metadata } from "next";
import { ArrowLeft, Search } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  const localize = translator(useLocale());

  return (
    <main
      id="main-content"
      className="hero-wash flex min-h-screen flex-col items-center justify-center px-5 py-16 text-center"
    >
      <Logo />
      <p className="mt-10 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-700">
        {localize("404 · Page not found")}
      </p>
      <h1 className="mt-3 max-w-2xl font-display text-[2.3rem] font-extrabold leading-[1.06] tracking-[-0.04em] text-ink sm:text-5xl">
        {localize("This street does not have that shop.")}
      </h1>
      <p className="mt-4 max-w-lg text-[0.9375rem] leading-relaxed text-muted sm:text-base">
        {localize(
          "The page may have moved, or the link may be out of date. Only approved and active shops have public pages on Weitrade.",
        )}
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <ButtonLink href="/">
          <ArrowLeft aria-hidden="true" className="size-4" />
          {localize("Back to homepage")}
        </ButtonLink>
        <ButtonLink href="/search" variant="secondary">
          <Search aria-hidden="true" className="size-4" />
          {localize("Explore the marketplace")}
        </ButtonLink>
      </div>
    </main>
  );
}
