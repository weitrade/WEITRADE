"use client";

import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { CircleCheck, Clock } from "lucide-react";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import {
  Button,
  ButtonLink,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

const steps = [
  {
    title: "Create your account",
    phase: "Available now",
    description:
      "Register with your email. Every new account starts with a secure customer profile.",
  },
  {
    title: "Apply to sell",
    phase: "Live now",
    description:
      "Tell us about your business. A marketplace administrator reviews your application. You cannot approve yourself.",
  },
  {
    title: "Build your storefront",
    phase: "Live now",
    description:
      "Choose a unique /shop/ address, add your logo, cover image, brand colour, location and contact details, then submit for review.",
  },
  {
    title: "Add products and start selling",
    phase: "Live now",
    description:
      "Upload your catalogue with prices in each shop’s currency, publish products, receive orders and reply to customers in your seller workspace.",
  },
];

interface SellerRoadmapDialogProps {
  triggerLabel?: string;
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  triggerClassName?: string;
}

export function SellerRoadmapDialog({
  triggerLabel = "See how selling works",
  triggerVariant = "outline-light",
  triggerSize = "lg",
  triggerClassName,
}: SellerRoadmapDialogProps) {
  const localize = translator(useLocale());

  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerSize}
        className={triggerClassName}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {localize(triggerLabel)}
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={localize("How selling on Weitrade works")}
        description={localize(
          "A quick, honest look at what is ready today and what comes next.",
        )}
        size="lg"
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              <Translation id="Close" />
            </Button>
            <ButtonLink
              href="/seller/onboarding"
              onClick={() => setOpen(false)}
            >
              <Translation id="Go to seller onboarding" />
            </ButtonLink>
          </>
        }
      >
        <ol className="space-y-4">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-100 font-display text-sm font-extrabold text-brand-800">
                {index + 1}
              </span>
              <div className="min-w-0 pt-0.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h3 className="font-display text-[0.9375rem] font-bold tracking-[-0.015em] text-ink">
                    {localize(step.title)}
                  </h3>
                  <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-muted">
                    {step.phase}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  {localize(step.description)}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <Alert
          variant="success"
          className="mt-6"
          title={localize(
            "Seller onboarding, storefronts and catalogues are live",
          )}
        >
          <p className="flex items-start gap-2">
            <CircleCheck
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            <span>
              {localize(
                "You can create your account, apply to sell, build a shop, submit it for review, publish products, receive orders and follow each moderation decision now. Payment processing is not implemented yet; buyers and sellers arrange payment directly for the moment.",
              )}
            </span>
          </p>
        </Alert>

        <p className="mt-3 flex items-center gap-2 text-xs text-muted">
          <Clock aria-hidden="true" className="size-3.5" />
          {localize(
            "We publish phase updates as each part of the marketplace is ready.",
          )}
        </p>
      </Modal>
    </>
  );
}
