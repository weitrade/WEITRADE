import Link from "next/link";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "accent"
  | "secondary"
  | "ghost"
  | "outline-light"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg" | "icon";

const baseStyles =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[background-color,color,border-color,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-50 active:translate-y-px";

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-800 text-white shadow-[0_12px_24px_-14px_rgb(16_51_42_/_0.8)] hover:bg-brand-700",
  accent:
    "bg-accent-500 text-white shadow-[0_12px_24px_-14px_rgb(207_106_47_/_0.9)] hover:bg-accent-600",
  secondary:
    "border border-line-strong bg-surface text-ink hover:border-brand-300 hover:bg-brand-50",
  ghost: "text-ink-soft hover:bg-ink/5 hover:text-ink",
  "outline-light":
    "border border-white/25 bg-white/5 text-white hover:border-white/40 hover:bg-white/10 focus-visible:ring-offset-brand-900",
  danger: "bg-danger-600 text-white hover:bg-danger-700",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-[0.8125rem]",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-[0.9375rem]",
  icon: "size-10 p-0",
};

export interface ButtonStyleProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: ButtonStyleProps = {}) {
  return cn(baseStyles, variantStyles[variant], sizeStyles[size], className);
}

type ButtonProps = ComponentProps<"button"> & ButtonStyleProps;

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, className })}
      {...props}
    />
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & ButtonStyleProps;

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonLinkProps) {
  return <Link className={buttonStyles({ variant, size, className })} {...props} />;
}
