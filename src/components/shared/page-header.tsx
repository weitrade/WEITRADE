import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: PageHeaderProps) {
  const localize = translator(useLocale());

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p className="inline-flex items-center gap-2 rounded-full border border-brand-200/70 bg-brand-50 px-3 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-brand-800">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-accent-400"
          />
          {localize(eyebrow)}
        </p>
        <h1 className="mt-3 font-display text-[1.9rem] font-extrabold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[2.35rem]">
          {localize(title)}
        </h1>
        {description ? (
          <p className="mt-2.5 max-w-2xl text-[0.9375rem] leading-relaxed text-muted">
            {localize(description)}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
