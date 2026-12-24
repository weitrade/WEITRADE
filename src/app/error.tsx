"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { ArrowLeft, CircleAlert } from "lucide-react";
import { useEffect } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const localize = translator(useLocale());

  useEffect(() => {
    // Log the error for local debugging without exposing it to the visitor.
    console.error("Unexpected application error", error);
  }, [error]);

  return (
    <main
      id="main-content"
      className="hero-wash flex min-h-screen flex-col items-center justify-center px-5 py-16 text-center"
    >
      <Logo />
      <span className="mt-10 inline-flex size-14 items-center justify-center rounded-2xl bg-danger-50 text-danger-700 ring-1 ring-inset ring-danger-200">
        <CircleAlert aria-hidden="true" className="size-6" />
      </span>
      <h1 className="mt-4 max-w-2xl font-display text-[2.1rem] font-extrabold leading-[1.08] tracking-[-0.04em] text-ink sm:text-4xl">
        {localize("Something went wrong on this page.")}
      </h1>
      <p className="mt-3 max-w-lg text-[0.9375rem] leading-relaxed text-muted">
        {localize(
          "Your account is still safe. Try the page again, or return to the homepage and continue browsing.",
        )}
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Button type="button" onClick={reset}>
          {localize("Try again")}
        </Button>
        <ButtonLink href="/" variant="secondary">
          <ArrowLeft aria-hidden="true" className="size-4" />
          {localize("Back to homepage")}
        </ButtonLink>
      </div>
    </main>
  );
}
