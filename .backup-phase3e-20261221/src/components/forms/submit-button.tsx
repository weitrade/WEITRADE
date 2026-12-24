"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

import {
  Button,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button";
import { Spinner } from "@/components/ui/loading";

interface SubmitButtonProps {
  children: ReactNode;
  pendingText?: string;
  disabled?: boolean;
  className?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Optional submitter name/value for forms with multiple intents. */
  name?: string;
  value?: string;
}

export function SubmitButton({
  children,
  pendingText = "Please wait…",
  disabled = false,
  className,
  variant = "primary",
  size = "md",
  name,
  value,
}: SubmitButtonProps) {
  const { pending } = useFormStatus();
  const isDisabled = pending || disabled;

  return (
    <Button
      type="submit"
      name={name}
      value={value}
      variant={variant}
      size={size}
      disabled={isDisabled}
      aria-disabled={isDisabled}
      className={className}
    >
      {pending ? (
        <>
          <Spinner size="sm" label={pendingText} />
          {pendingText}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
