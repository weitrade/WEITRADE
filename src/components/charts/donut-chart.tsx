import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { cn } from "@/lib/utils";

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  /** Text inside the ring. */
  centerValue?: string;
  centerLabel?: string;
  size?: number;
  thickness?: number;
  ariaLabel: string;
  className?: string;
  showLegend?: boolean;
  legendValueFormatter?: (value: number) => string;
}

/**
 * Accessible SVG donut chart. Pure server component; scales with its container.
 * Shows a neutral track when there is no data instead of inventing values.
 */
export function DonutChart({
  segments,
  centerValue,
  centerLabel,
  size = 168,
  thickness = 16,
  ariaLabel,
  className,
  showLegend = false,
  legendValueFormatter = (value) => value.toLocaleString(),
}: DonutChartProps) {
  const localize = translator(useLocale());

  const total = segments.reduce(
    (sum, segment) => sum + Math.max(0, segment.value),
    0,
  );
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;
  const arcs = segments
    .filter((segment) => segment.value > 0)
    .map((segment) => {
      const fraction = segment.value / total;
      const length = fraction * circumference;
      const arc = {
        ...segment,
        dasharray: `${Math.max(0, length - 2)} ${circumference - Math.max(0, length - 2)}`,
        dashoffset: -offset,
      };
      offset += length;
      return arc;
    });

  return (
    <div className={cn("flex flex-col items-center gap-4", className)}>
      <div
        role="img"
        aria-label={localize(ariaLabel)}
        className="relative shrink-0"
        style={{ width: size, height: size, maxWidth: "100%" }}
      >
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="size-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--color-surface-muted)"
            strokeWidth={thickness}
          />
          {total > 0
            ? arcs.map((arc) => (
                <circle
                  key={arc.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth={thickness}
                  strokeDasharray={arc.dasharray}
                  strokeDashoffset={arc.dashoffset}
                  strokeLinecap={arcs.length === 1 ? "round" : "butt"}
                  className="transition-[stroke-dasharray] duration-500 motion-reduce:transition-none"
                />
              ))
            : null}
        </svg>
        {(centerValue || centerLabel) && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
            {centerValue ? (
              <span className="font-display text-2xl font-extrabold leading-none tracking-[-0.04em] text-ink">
                {centerValue}
              </span>
            ) : null}
            {centerLabel ? (
              <span className="mt-1.5 max-w-[7rem] text-[0.625rem] font-semibold uppercase leading-tight tracking-[0.08em] text-muted">
                {localize(centerLabel)}
              </span>
            ) : null}
          </div>
        )}
      </div>

      {showLegend ? (
        <ul className="w-full space-y-1.5">
          {segments.map((segment) => (
            <li
              key={segment.label}
              className="flex items-center justify-between gap-3 text-xs"
            >
              <span className="flex min-w-0 items-center gap-2 text-ink-soft">
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: segment.color }}
                />
                <span className="truncate">{localize(segment.label)}</span>
              </span>
              <span className="shrink-0 font-semibold text-ink">
                {legendValueFormatter(segment.value)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
