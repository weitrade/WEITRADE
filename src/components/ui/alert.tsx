import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

export type AlertVariant = "info" | "success" | "warning" | "error";

const alertStyles: Record<AlertVariant, { wrap: string; icon: LucideIcon }> = {
  info: { wrap: "border-info-200 bg-info-50 text-info-700", icon: Info },
  success: {
    wrap: "border-brand-200 bg-brand-50 text-brand-800",
    icon: CircleCheck,
  },
  warning: {
    wrap: "border-warning-200 bg-warning-50 text-amber-900",
    icon: TriangleAlert,
  },
  error: {
    wrap: "border-danger-200 bg-danger-50 text-danger-700",
    icon: CircleAlert,
  },
};

interface AlertProps extends Omit<ComponentProps<"div">, "title"> {
  variant?: AlertVariant;
  title?: ReactNode;
}

export function Alert({
  variant = "info",
  title,
  className,
  children,
  ...props
}: AlertProps) {
  const localize = translator(useLocale());

  const { wrap, icon: Icon } = alertStyles[variant];
  const isUrgent = variant === "error";

  return (
    <div
      role={isUrgent ? "alert" : undefined}
      className={cn(
        "flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm leading-relaxed",
        wrap,
        className,
      )}
      {...props}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
      <div className="min-w-0 space-y-0.5">
        {title ? <p className="font-semibold">{localize(title)}</p> : null}
        {children ? <div>{localize(children)}</div> : null}
      </div>
    </div>
  );
}
