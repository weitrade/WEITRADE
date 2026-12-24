import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: LucideIcon;
  eyebrow?: string;
  title: string;
  description: string;
  action?: ReactNode;
  secondaryAction?: ReactNode;
  className?: string;
  compact?: boolean;
}

export function EmptyState({
  icon: Icon,
  eyebrow,
  title,
  description,
  action,
  secondaryAction,
  className,
  compact = false,
}: EmptyStateProps) {
  const localize = translator(useLocale());

  return (
    <div
      className={cn(
        "hero-wash flex flex-col items-center justify-center rounded-card border border-line bg-surface px-6 text-center shadow-soft",
        compact ? "py-9" : "py-14",
        className,
      )}
    >
      {Icon ? (
        <span className="mb-4 inline-flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-[0_14px_28px_-16px_rgb(8_110_71_/_0.9)]">
          <Icon aria-hidden="true" className="size-6" />
        </span>
      ) : null}
      {eyebrow ? (
        <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-accent-100 px-3 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-accent-800">
          {localize(eyebrow)}
        </p>
      ) : null}
      <h3 className="font-display text-xl font-bold tracking-[-0.025em] text-ink">
        {localize(title)}
      </h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
        {localize(description)}
      </p>
      {action || secondaryAction ? (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}
