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
  "inline-flex items-center justify-center gap-2 rounded-xl text-center font-semibold transition-[background-color,color,border-color,box-shadow,transform,filter] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-50 active:translate-y-px hover:-translate-y-[1px]";

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-700 text-white shadow-sm hover:bg-brand-900",
  accent:
    "bg-gold-300 text-brand-950 shadow-sm hover:bg-gold-400",
  secondary:
    "border border-line-strong bg-surface text-ink shadow-[0_1px_2px_rgb(8_38_28_/_0.04)] hover:border-brand-300 hover:bg-brand-50",
  ghost: "text-ink-soft hover:bg-brand-50 hover:text-brand-900",
  "outline-light":
    "border border-white/30 bg-white/5 text-white hover:border-white/50 hover:bg-white/10 focus-visible:ring-offset-brand-900",
  danger: "bg-danger-600 text-white hover:bg-danger-700",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "min-h-10 px-4 py-2 text-[0.8125rem]",
  md: "min-h-11 px-5 py-2 text-sm",
  lg: "min-h-12 px-6 py-2 text-[0.9375rem]",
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
