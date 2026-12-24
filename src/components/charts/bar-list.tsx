import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { cn } from "@/lib/utils";

export interface BarListItem {
  label: string;
  value: number;
  /** Optional text shown at the right instead of the raw value. */
  displayValue?: string;
  color?: string;
  hint?: string;
}

interface BarListProps {
  items: BarListItem[];
  /** Maximum value used for bar widths. Defaults to the largest item. */
  max?: number;
  emptyLabel?: string;
  ariaLabel: string;
  className?: string;
}

/** Accessible horizontal bar list used for status and category breakdowns. */
export function BarList({
  items,
  max,
  emptyLabel = "No data yet",
  ariaLabel,
  className,
}: BarListProps) {
  const localize = translator(useLocale());

  const peak = max ?? Math.max(1, ...items.map((item) => item.value));
  const hasAny = items.some((item) => item.value > 0);

  return (
    <div
      className={cn("space-y-3", className)}
      role="group"
      aria-label={localize(ariaLabel)}
    >
      {!hasAny && items.length === 0 ? (
        <p className="text-sm text-muted">{localize(emptyLabel)}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const pct = Math.min(
              100,
              Math.round((Math.max(0, item.value) / peak) * 100),
            );
            return (
              <li key={item.label}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor: item.color ?? "var(--color-brand-500)",
                      }}
                    />
                    <span className="truncate font-medium text-ink-soft">
                      {localize(item.label)}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-ink">
                    {item.displayValue ?? item.value.toLocaleString()}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: item.color ?? "var(--color-brand-500)",
                    }}
                  />
                </div>
                {item.hint ? (
                  <p className="mt-1 text-[0.6875rem] text-muted">
                    {localize(item.hint)}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
