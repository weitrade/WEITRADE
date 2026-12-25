import { getLocale } from "next-intl/server";
import { translator } from "@/i18n/translate";

/**
 * Loading skeleton for the public storefront. Mirrors the hero card, catalogue
 * grid and shop details panel so navigation feels instant.
 */
export default async function ShopLoading() {
  const localize = translator(await getLocale());

  return (
    <div className="container-page pb-12 pt-5" role="status" aria-live="polite">
      <span className="sr-only">{localize("Loading shop")}…</span>
      <div aria-hidden="true">
        <div className="h-4 w-36 animate-pulse rounded-full bg-surface-muted" />
        <div className="mt-5 overflow-hidden rounded-[1.25rem] border border-line bg-surface">
          <div className="h-40 animate-pulse bg-surface-muted sm:h-56 lg:h-64" />
          <div className="flex flex-col gap-4 px-4 pb-6 sm:flex-row sm:items-end sm:px-7">
            <div className="-mt-10 size-20 shrink-0 animate-pulse rounded-2xl border-4 border-surface bg-surface-muted sm:-mt-12 sm:size-24" />
            <div className="min-w-0 flex-1 space-y-2.5 pb-1 sm:pb-2">
              <div className="h-5 w-28 animate-pulse rounded-full bg-surface-muted" />
              <div className="h-8 w-56 max-w-full animate-pulse rounded-lg bg-surface-muted" />
              <div className="h-4 w-44 max-w-full animate-pulse rounded-full bg-surface-muted" />
            </div>
            <div className="h-11 w-full shrink-0 animate-pulse rounded-xl bg-surface-muted sm:w-40" />
          </div>
        </div>

        <div className="mt-9 grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-10">
          <div className="space-y-6">
            <div className="space-y-2.5">
              <div className="h-3 w-24 animate-pulse rounded-full bg-surface-muted" />
              <div className="h-7 w-48 animate-pulse rounded-lg bg-surface-muted" />
              <div className="h-4 w-full max-w-xl animate-pulse rounded-full bg-surface-muted" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="overflow-hidden rounded-2xl border border-line bg-surface"
                >
                  <div className="aspect-square animate-pulse bg-surface-muted" />
                  <div className="space-y-2 p-3">
                    <div className="h-3 w-16 animate-pulse rounded-full bg-surface-muted" />
                    <div className="h-4 w-full animate-pulse rounded-full bg-surface-muted" />
                    <div className="h-5 w-24 animate-pulse rounded-full bg-surface-muted" />
                    <div className="h-9 w-full animate-pulse rounded-xl bg-surface-muted" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="h-20 animate-pulse border-b border-line bg-surface-muted" />
            <div className="space-y-4 p-5">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex gap-3">
                  <div className="size-9 shrink-0 animate-pulse rounded-xl bg-surface-muted" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-20 animate-pulse rounded-full bg-surface-muted" />
                    <div className="h-4 w-full animate-pulse rounded-full bg-surface-muted" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
