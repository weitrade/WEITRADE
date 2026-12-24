import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { LoaderCircle } from "lucide-react";

import { cn } from "@/lib/utils";

const spinnerSizes = {
  sm: "size-4",
  md: "size-5",
  lg: "size-8",
} as const;

interface SpinnerProps {
  size?: keyof typeof spinnerSizes;
  className?: string;
  label?: string;
}

export function Spinner({
  size = "md",
  className,
  label = "Loading",
}: SpinnerProps) {
  const localize = translator(useLocale());

  return (
    <span role="status" className="inline-flex items-center">
      <LoaderCircle
        aria-hidden="true"
        className={cn("animate-spin", spinnerSizes[size], className)}
      />
      <span className="sr-only">{localize(label)}</span>
    </span>
  );
}

export function PageLoader({ label = "Loading page" }: { label?: string }) {
  const localize = translator(useLocale());

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-line bg-surface shadow-soft">
        <Spinner size="md" className="text-brand-700" label={localize(label)} />
      </span>
      <p className="text-sm font-medium text-muted">{localize(label)}…</p>
    </div>
  );
}

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-card border border-line bg-surface p-5",
        className,
      )}
    >
      <div className="h-4 w-1/3 rounded-full bg-surface-muted" />
      <div className="mt-4 h-8 w-1/2 rounded-full bg-surface-muted" />
      <div className="mt-3 h-3 w-2/3 rounded-full bg-surface-muted" />
    </div>
  );
}
