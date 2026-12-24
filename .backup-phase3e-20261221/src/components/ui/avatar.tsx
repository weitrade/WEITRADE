import { cn, getInitials } from "@/lib/utils";

const sizeStyles = {
  sm: "size-8 text-[0.65rem]",
  md: "size-10 text-xs",
  lg: "size-12 text-sm",
  xl: "size-20 text-xl",
} as const;

interface InitialsAvatarProps {
  name: string | null | undefined;
  size?: keyof typeof sizeStyles;
  className?: string;
}

export function InitialsAvatar({ name, size = "md", className }: InitialsAvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-display font-bold tracking-[-0.02em] text-brand-800 ring-1 ring-inset ring-brand-200",
        sizeStyles[size],
        className,
      )}
    >
      {getInitials(name)}
    </span>
  );
}
