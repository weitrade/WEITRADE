import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
export default function Loading() {
  const localize = translator(useLocale());

  return (
    <div
      role="status"
      className="mx-auto max-w-6xl space-y-6 motion-safe:animate-pulse"
    >
      <span className="sr-only">{localize("Loading dashboard")}</span>
      <div className="h-44 rounded-panel bg-brand-100" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 rounded-card bg-surface-muted" />
        ))}
      </div>
      <div className="h-64 rounded-panel bg-surface-muted" />
    </div>
  );
}
