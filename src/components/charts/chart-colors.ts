/** Shared chart palette. Uses the Weitrade design tokens. */
export const CHART_COLORS = {
  emerald: "#13ab6b",
  emeraldDeep: "#0a6e47",
  brand: "#0a8a56",
  lime: "#a3e635",
  gold: "#f0ae25",
  goldDeep: "#b36c0d",
  sky: "#3b82f6",
  skyDeep: "#1d4ed8",
  rose: "#e5687a",
  purple: "#a07cc5",
  slate: "#bcd5c6",
  red: "#ef4444",
  muted: "#dcebe2",
} as const;

export type ChartTone =
  | "emerald"
  | "emeraldDeep"
  | "lime"
  | "gold"
  | "sky"
  | "rose"
  | "purple"
  | "red"
  | "slate";

export const CHART_TONE_HEX: Record<ChartTone, string> = {
  emerald: CHART_COLORS.emerald,
  emeraldDeep: CHART_COLORS.emeraldDeep,
  lime: CHART_COLORS.lime,
  gold: CHART_COLORS.gold,
  sky: CHART_COLORS.sky,
  rose: CHART_COLORS.rose,
  purple: CHART_COLORS.purple,
  red: CHART_COLORS.red,
  slate: CHART_COLORS.slate,
};

export const CHART_TONE_BG: Record<ChartTone, string> = {
  emerald: "bg-[#13ab6b]",
  emeraldDeep: "bg-[#0a6e47]",
  lime: "bg-[#a3e635]",
  gold: "bg-[#f0ae25]",
  sky: "bg-[#3b82f6]",
  rose: "bg-[#e5687a]",
  purple: "bg-[#a07cc5]",
  red: "bg-[#ef4444]",
  slate: "bg-[#bcd5c6]",
};
