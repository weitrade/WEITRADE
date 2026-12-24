import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

const fieldBase =
  "w-full rounded-xl border border-line-strong bg-surface px-3.5 text-[0.9375rem] text-ink shadow-[inset_0_1px_2px_rgb(21_36_30_/_0.04)] transition-[border-color,box-shadow] duration-200 placeholder:text-muted/75 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted disabled:opacity-75 aria-[invalid=true]:border-danger-500 aria-[invalid=true]:focus:border-danger-500 aria-[invalid=true]:focus:ring-danger-500/10";

export function Input({
  className,
  type = "text",
  ...props
}: ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(fieldBase, "h-11", className)}
      {...props}
    />
  );
}

export function Textarea({
  className,
  rows = 4,
  ...props
}: ComponentProps<"textarea">) {
  return (
    <textarea
      rows={rows}
      className={cn(
        fieldBase,
        "min-h-28 resize-y py-3 leading-relaxed",
        className,
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: ComponentProps<"select">) {
  return (
    <select
      className={cn(fieldBase, "h-11 appearance-none pr-9", className)}
      {...props}
    >
      {children}
    </select>
  );
}

interface FieldProps {
  htmlFor: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Accessible form field wrapper. Inputs should reference
 * `${htmlFor}-error` / `${htmlFor}-hint` in aria-describedby.
 */
export function Field({
  htmlFor,
  label,
  hint,
  error,
  optional = false,
  className,
  children,
}: FieldProps) {
  const localize = translator(useLocale());

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label
          htmlFor={htmlFor}
          className="text-[0.8125rem] font-semibold text-ink-soft"
        >
          {localize(label)}
        </label>
        {optional ? (
          <span className="text-xs font-medium text-muted">
            {localize("Optional")}
          </span>
        ) : null}
      </div>
      {children}
      {hint && !error ? (
        <p
          id={`${htmlFor}-hint`}
          className="text-xs leading-relaxed text-muted"
        >
          {localize(hint)}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${htmlFor}-error`}
          role="alert"
          className="flex items-start gap-1.5 text-xs font-medium leading-relaxed text-danger-700"
        >
          {localize(error)}
        </p>
      ) : null}
    </div>
  );
}
