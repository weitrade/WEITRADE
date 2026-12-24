import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  align?: "left" | "center";
  className?: string;
  id?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  align = "left",
  className,
  id,
}: SectionHeadingProps) {
  const localize = translator(useLocale());

  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        align === "center" && "sm:flex-col sm:items-center sm:text-center",
        className,
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow ? (
          <p className="mb-2.5 flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-700">
            <span aria-hidden="true" className="h-px w-5 bg-accent-400" />
            {localize(eyebrow)}
          </p>
        ) : null}
        <h2
          id={id}
          className="font-display text-[1.75rem] font-extrabold leading-[1.12] tracking-[-0.035em] text-ink sm:text-4xl"
        >
          {localize(title)}
        </h2>
        {description ? (
          <p className="mt-3 max-w-xl text-[0.9375rem] leading-relaxed text-muted sm:text-base">
            {localize(description)}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
