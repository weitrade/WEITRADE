import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import type { ReactNode } from "react";

interface PublicPageHeroProps {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}

export function PublicPageHero({
  eyebrow,
  title,
  description,
  children,
}: PublicPageHeroProps) {
  const localize = translator(useLocale());

  return (
    <section className="page-hero relative overflow-hidden border-b border-brand-800">
      <div
        aria-hidden="true"
        className="dot-grid-light pointer-events-none absolute inset-0 opacity-25 [mask-image:linear-gradient(to_bottom_right,black,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-28 size-72 rounded-full border border-white/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-6 -top-12 size-44 rounded-full border border-gold-400/25"
      />
      <div className="container-page relative py-10 sm:py-14">
        <p className="flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-gold-300">
          <span aria-hidden="true" className="h-px w-5 bg-gold-400" />
          {localize(eyebrow)}
        </p>
        <h1 className="mt-3 max-w-3xl font-display text-[2.1rem] font-extrabold leading-[1.06] tracking-[-0.04em] text-white sm:text-[2.9rem]">
          {localize(title)}
        </h1>
        {description ? (
          <p className="mt-3 max-w-2xl text-[0.9375rem] leading-relaxed text-brand-50/80 sm:text-base">
            {localize(description)}
          </p>
        ) : null}
        {children ? <div className="mt-6">{children}</div> : null}
      </div>
    </section>
  );
}
