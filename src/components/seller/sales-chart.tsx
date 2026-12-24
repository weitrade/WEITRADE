"use client";
import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { useState } from "react";
import { ChartNoAxesCombined } from "lucide-react";
import { money, precision } from "@/lib/markets";

export function SalesChart({
  months,
  currency = "RWF",
}: {
  currency?: string;
  months: { label: string; value: number }[];
}) {
  const localize = translator(useLocale());

  const [period, setPeriod] = useState(6);
  const formatSales = (value: number) => money(value, currency);
  const points = months.slice(-period);
  const peak = Math.ceil(Math.max(...points.map((m) => m.value), 1) / 4) * 4;
  const scale = new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: peak < 1000 ? Math.max(1, precision(currency)) : 1,
  });
  const xy = points.map((m, i) => [
    48 + (i * 296) / (points.length - 1),
    118 - (100 * m.value) / peak,
  ]);
  const path = xy
    .map(([x, y], i) => (i === 0 ? "M" : "L") + x + " " + y)
    .join(" ");
  return (
    <section className="min-w-0 rounded-card border border-line bg-white p-4 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display font-extrabold">
          <ChartNoAxesCombined size={20} className="text-brand-600" />
          {localize("Sales overview")}
        </h2>
        <select
          aria-label={localize("Sales period")}
          className="rounded-lg border border-line p-1.5 text-xs"
          value={period}
          onChange={(e) => setPeriod(Number(e.target.value))}
        >
          {[3, 6, 12].map((n) => (
            <option key={n} value={n}>
              {n} {localize("months")}
            </option>
          ))}
        </select>
      </div>
      <p className="mt-2 font-display text-xl font-bold" aria-live="polite">
        {formatSales(points.reduce((sum, m) => sum + m.value, 0))}
      </p>
      <p className="text-xs text-muted">
        {localize("Delivered orders by month placed")}
      </p>
      <svg
        className="mx-auto mt-2 w-full max-h-44"
        viewBox="0 0 360 145"
        role="img"
        aria-label={points
          .map((m) => m.label + " " + formatSales(m.value))
          .join(", ")}
      >
        <defs>
          <linearGradient id="sales" x2="0" y2="1">
            <stop stopColor="#1678ff" stopOpacity=".35" />
            <stop offset="1" stopColor="#1678ff" stopOpacity=".03" />
          </linearGradient>
        </defs>
        {[18, 43, 68, 93, 118].map((y) => (
          <g key={y}>
            <text
              x="39"
              y={y + 4}
              textAnchor="end"
              fontSize="11"
              fill="#526582"
            >
              {scale.format(
                (peak * (118 - y)) / 100 / 10 ** precision(currency),
              )}
            </text>
            <path d={"M48 " + y + "H344"} stroke="#dce5f2" />
          </g>
        ))}
        <path d={path + " V118 H48 Z"} fill="url(#sales)" />
        <path d={path} fill="none" stroke="#075fe2" strokeWidth="2.6" />
        {xy.map(([x, y], i) => (
          <g key={x}>
            <circle
              cx={x}
              cy={y}
              r="4"
              stroke="#075fe2"
              strokeWidth="2"
              fill="white"
            >
              <title>
                {localize(points[i].label)} · {formatSales(points[i].value)}
              </title>
            </circle>
            {(period !== 12 || i % 2 === 0) && (
              <text
                x={x}
                y="138"
                textAnchor="middle"
                fontSize="11"
                fill="#526582"
              >
                {points[i].label.slice(0, 3)}
              </text>
            )}
          </g>
        ))}
      </svg>
    </section>
  );
}
