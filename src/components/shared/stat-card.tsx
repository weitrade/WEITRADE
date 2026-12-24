import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  /** Tailwind classes for the icon tile background and text. */
  tone?: string;
  /** 0–100 progress value. Shows a small ring when a number is given. */
  progress?: number;
  /** Accessible label for the progress ring. */
  progressLabel?: string;
  className?: string;
}

/**
 * KPI card with optional circular progress ring, styled after the Weitrade
 * dashboard reference. Values are supplied by the caller from real data.
 */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "bg-brand-50 text-brand-700 ring-brand-100",
  progress,
  progressLabel,
  className,
}: StatCardProps) {
  const localize = translator(useLocale());

  const pct =
    typeof progress === "number" ? Math.max(0, Math.min(100, progress)) : null;
  const radius = 20;
  const circumference = 2 * Math.PI * radius;

  return (
    <Card className={cn("relative p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
          {localize(label)}
        </p>
        {Icon ? (
          <span
            className={cn(
              "inline-flex size-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset",
              tone,
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
          </span>
        ) : null}
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[1.75rem] font-extrabold leading-none tracking-[-0.04em] text-ink">
            {value}
          </p>
          {hint ? (
            <p className="mt-2 text-xs leading-relaxed text-muted">
              {localize(hint)}
            </p>
          ) : null}
        </div>

        {pct !== null ? (
          <div
            className="relative size-14 shrink-0"
            role="img"
            aria-label={`${progressLabel ?? label}: ${pct}%`}
          >
            <svg
              viewBox="0 0 48 48"
              className="size-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="24"
                cy="24"
                r={radius}
                fill="none"
                stroke="var(--color-surface-muted)"
                strokeWidth="5"
              />
              <circle
                cx="24"
                cy="24"
                r={radius}
                fill="none"
                stroke="var(--color-brand-500)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={`${(pct / 100) * circumference} ${circumference}`}
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-[0.625rem] font-bold text-brand-800">
              {pct}%
            </span>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
