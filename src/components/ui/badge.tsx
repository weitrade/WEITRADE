import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "neutral"
  | "brand"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "outline"
  | "dark";

const variantStyles: Record<BadgeVariant, string> = {
  neutral: "bg-surface-muted text-ink-soft",
  brand: "bg-brand-100 text-brand-800",
  accent: "bg-accent-100 text-accent-800",
  success: "bg-brand-100 text-brand-800",
  warning: "bg-warning-100 text-warning-700",
  danger: "bg-danger-100 text-danger-700",
  info: "bg-info-100 text-info-700",
  outline: "border border-line-strong bg-transparent text-ink-soft",
  dark: "bg-brand-900 text-brand-50",
};

interface BadgeProps extends ComponentProps<"span"> {
  variant?: BadgeVariant;
  dot?: boolean;
}

export function Badge({
  variant = "neutral",
  dot = false,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold uppercase leading-none tracking-[0.08em]",
        variantStyles[variant],
        className,
      )}
      {...props}
    >
      {dot ? (
        <span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-80" />
      ) : null}
      {children}
    </span>
  );
}
