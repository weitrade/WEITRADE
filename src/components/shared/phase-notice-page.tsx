import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { ArrowLeft, CircleCheck, Clock } from "lucide-react";

import type { PlannedSection } from "@/config/planned";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface PhaseNoticePageProps {
  section: PlannedSection;
  backHref: string;
  backLabel: string;
  areaLabel: string;
}

/**
 * Honest placeholder for routes that are part of the product map but whose
 * feature is scheduled for a later phase. It shows no fake records.
 */
export function PhaseNoticePage({
  section,
  backHref,
  backLabel,
  areaLabel,
}: PhaseNoticePageProps) {
  const localize = translator(useLocale());

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <div>
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-700">
          {localize(areaLabel)}
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.035em] text-ink sm:text-4xl">
          {localize(section.title)}
        </h1>
        <p className="mt-3 max-w-2xl text-[0.9375rem] leading-relaxed text-muted sm:text-base">
          {localize(section.description)}
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface-muted/60 px-6 py-4">
          <Badge variant="accent">
            {localize("Planned for Phase")} {section.phase}
          </Badge>
          <span className="text-sm font-medium text-ink-soft">
            {section.phaseName}
          </span>
        </div>

        <div className="grid gap-8 p-6 sm:p-8 md:grid-cols-[1.1fr_0.9fr]">
          <div>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              {localize("What this area will include")}
            </h2>
            <ul className="mt-4 space-y-3">
              {section.bullets.map((bullet) => (
                <li
                  key={bullet}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-soft"
                >
                  <CircleCheck
                    aria-hidden="true"
                    className="mt-0.5 size-4.5 shrink-0 text-brand-600"
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>

          <aside className="rounded-2xl border border-brand-100 bg-brand-50 p-5">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-white/70 text-brand-700 ring-1 ring-inset ring-brand-100">
              <Clock aria-hidden="true" className="size-4.5" />
            </span>
            <h2 className="mt-3 font-display text-base font-bold tracking-[-0.02em] text-brand-900">
              {localize("Not live yet")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-brand-900/75">
              {localize(
                "Weitrade is built in phases: accounts and security came first, and Phase 2 added seller onboarding, storefronts and moderation. This section is reserved for a later phase, so it shows no sample records and does not pretend to be finished.",
              )}
            </p>
          </aside>
        </div>
      </Card>

      <ButtonLink href={backHref} variant="secondary" size="sm">
        <ArrowLeft aria-hidden="true" className="size-4" />
        {localize(backLabel)}
      </ButtonLink>
    </div>
  );
}
