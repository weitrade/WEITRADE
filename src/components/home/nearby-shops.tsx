import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { ArrowRight, Clock, MapPin, Store, Truck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";

const coverage = ["Kigali", "Huye", "Musanze", "Rubavu"];

const features = [
  {
    icon: MapPin,
    title: "Search by district",
    description:
      "Use your location or pick a city to find approved shops nearby.",
  },
  {
    icon: Truck,
    title: "See pickup and delivery options",
    description:
      "Compare how each shop delivers or lets you collect your order.",
  },
  {
    icon: Store,
    title: "Discover local shopfronts",
    description:
      "Every result opens a real storefront with its own catalogue and story.",
  },
];

const mapPins = [
  { name: "Rubavu", position: "left-[8%] top-[20%]" },
  { name: "Musanze", position: "right-[10%] top-[26%]" },
  { name: "Kigali", position: "left-[48%] top-[43%]" },
  { name: "Huye", position: "left-[20%] bottom-[16%]" },
];

export function NearbyShops() {
  const localize = translator(useLocale());

  return (
    <section className="container-page pb-16 sm:pb-20">
      <div className="overflow-hidden rounded-panel border border-line bg-surface shadow-soft lg:grid lg:grid-cols-[0.95fr_1.05fr]">
        <div className="p-7 sm:p-10 lg:p-12">
          <p className="mb-2.5 flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-700">
            <span aria-hidden="true" className="h-px w-5 bg-accent-400" />
            {localize("Nearby shops")}
          </p>
          <h2 className="font-display text-[1.75rem] font-extrabold leading-[1.12] tracking-[-0.035em] text-ink sm:text-4xl">
            {localize("Find what is close to you.")}
          </h2>
          <p className="mt-3 max-w-lg text-[0.9375rem] leading-relaxed text-muted sm:text-base">
            {localize(
              "Map-based nearby discovery is on the roadmap. For now, search for an approved shop by name or city, then open its storefront to see its catalogue and contact details.",
            )}
          </p>

          <ul className="mt-7 space-y-4">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <li key={feature.title} className="flex items-start gap-4">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                    <Icon aria-hidden="true" className="size-4.5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {localize(feature.title)}
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted">
                      {localize(feature.description)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="mt-7 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted">
              {localize("Planned coverage:")}
            </span>
            {coverage.map((place) => (
              <span
                key={place}
                className="rounded-full border border-line bg-canvas px-2.5 py-1 text-xs font-medium text-ink-soft"
              >
                {place}
              </span>
            ))}
          </div>

          <div className="mt-8">
            <ButtonLink href="/search" variant="secondary">
              {localize("Explore the marketplace")}
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </div>
        </div>

        <div className="relative min-h-[21rem] overflow-hidden border-t border-line bg-brand-50 lg:min-h-[32rem] lg:border-l lg:border-t-0">
          <div
            aria-hidden="true"
            className="dot-grid absolute inset-0 opacity-40"
          />

          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative size-[25rem] rounded-full border border-brand-200/80 sm:size-[28rem]">
              <div className="absolute inset-[13%] rounded-full border border-brand-200/70" />
              <div className="absolute inset-[28%] rounded-full border border-dashed border-brand-300/70" />
              <div className="absolute inset-[42%] rounded-full border border-brand-300/70 bg-brand-100/70" />

              <div className="absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-3 text-center shadow-soft">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <Clock
                    aria-hidden="true"
                    className="size-3.5 text-accent-600"
                  />
                  {localize("Map preview")}
                </span>
                <Badge variant="accent">{localize("Roadmap")}</Badge>
              </div>

              {mapPins.map((pin) => (
                <span
                  key={pin.name}
                  className={`absolute ${pin.position} inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink shadow-soft`}
                >
                  <MapPin
                    aria-hidden="true"
                    className="size-3.5 text-accent-600"
                  />
                  {pin.name}
                </span>
              ))}
            </div>
          </div>

          <p className="absolute inset-x-4 bottom-4 text-center text-[0.6875rem] font-medium text-ink-soft/70">
            {localize("Illustrative map preview · not real shop locations")}
          </p>
        </div>
      </div>
    </section>
  );
}
