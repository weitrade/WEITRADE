import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { cn } from "@/lib/utils";

export interface TrendPoint {
  label: string;
  value: number;
}

interface TrendChartProps {
  points: TrendPoint[];
  color?: string;
  ariaLabel: string;
  className?: string;
  formatValue?: (value: number) => string;
}

/**
 * Accessible SVG line/area chart for genuine time-series data.
 * Renders a calm baseline when every value is zero.
 */
export function TrendChart({
  points,
  color = "#13ab6b",
  ariaLabel,
  className,
  formatValue = (value) => value.toLocaleString(),
}: TrendChartProps) {
  const localize = translator(useLocale());

  const width = 520;
  const height = 180;
  const padding = { top: 16, right: 12, bottom: 28, left: 12 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;
  const peak = Math.max(1, ...points.map((point) => point.value));
  const stepX = points.length > 1 ? innerW / (points.length - 1) : 0;

  const coords = points.map((point, index) => ({
    x: padding.left + index * stepX,
    y: padding.top + innerH - (point.value / peak) * innerH,
    ...point,
  }));

  const linePath = coords
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`,
    )
    .join(" ");
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padding.top + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padding.top + innerH).toFixed(1)} Z`
      : "";

  const summary = points
    .map((point) => `${point.label}: ${formatValue(point.value)}`)
    .join(", ");

  return (
    <div className={cn("w-full", className)}>
      <div
        role="img"
        aria-label={`${ariaLabel}. ${summary}`}
        className="w-full"
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full"
          aria-hidden="true"
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = padding.top + innerH * ratio;
            return (
              <line
                key={ratio}
                x1={padding.left}
                x2={width - padding.right}
                y1={y}
                y2={y}
                stroke="var(--color-line)"
                strokeDasharray={ratio === 1 ? undefined : "3 5"}
                strokeWidth="1"
              />
            );
          })}

          {areaPath ? (
            <path d={areaPath} fill={color} fillOpacity="0.1" />
          ) : null}
          {linePath ? (
            <path
              d={linePath}
              fill="none"
              stroke={color}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {coords.map((point, index) => (
            <g key={`${point.label}-${index}`}>
              <circle
                cx={point.x}
                cy={point.y}
                r="3.5"
                fill="#fff"
                stroke={color}
                strokeWidth="2"
              />
              {(index === 0 ||
                index === coords.length - 1 ||
                coords.length <= 6) && (
                <text
                  x={point.x}
                  y={height - 8}
                  textAnchor={
                    index === 0
                      ? "start"
                      : index === coords.length - 1
                        ? "end"
                        : "middle"
                  }
                  fontSize="10"
                  fill="var(--color-muted)"
                >
                  {localize(point.label)}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
