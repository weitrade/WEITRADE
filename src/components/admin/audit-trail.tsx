import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { ScrollText } from "lucide-react";

import type { AuditEntry } from "@/types/domain";

const ACTION_LABELS: Record<string, string> = {
  "shop.status_changed": "Shop status changed",
  "seller.status_changed": "Seller status changed",
  "role.granted": "Role granted",
  "role.updated": "Role updated",
  "role.revoked": "Role revoked",
};

function humanize(value: string) {
  return value
    .replace(/[_.]+/g, " ")
    .replace(/^./, (character) => character.toUpperCase());
}

interface AuditTrailProps {
  entries: readonly AuditEntry[];
  title?: string;
}

/**
 * Read-only audit history for one moderated record. Entries are written only
 * by database triggers; administrators can read them and nothing here is
 * editable from the client.
 */
export function AuditTrail({ entries, title = "Audit log" }: AuditTrailProps) {
  const localize = translator(useLocale());

  return (
    <section className="min-w-0">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
          <ScrollText aria-hidden="true" className="size-4" />
        </span>
        <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
          {localize(title)}
        </h2>
      </div>

      {entries.length === 0 ? (
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {localize(
            "No audited status changes have been recorded for this record yet.",
          )}
        </p>
      ) : (
        <ol className="mt-4 space-y-3">
          {entries.map((entry) => {
            const metadata = entry.metadata ?? {};
            const from =
              typeof metadata.from === "string" ? metadata.from : null;
            const to = typeof metadata.to === "string" ? metadata.to : null;

            return (
              <li
                key={entry.id}
                className="rounded-2xl border border-line bg-surface-muted/40 px-4 py-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">
                    {ACTION_LABELS[entry.action] ?? humanize(entry.action)}
                  </p>
                  <span className="text-xs text-muted">
                    {localize.date(entry.createdAt, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                {from && to ? (
                  <p className="mt-1.5 text-xs font-medium text-ink-soft">
                    {humanize(from)}
                    <span aria-hidden="true" className="mx-1.5 text-muted">
                      →
                    </span>
                    <span className="sr-only">{localize("to")} </span>
                    {humanize(to)}
                  </p>
                ) : null}
                {entry.reason ? (
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                    {localize("Reason:")} {entry.reason}
                  </p>
                ) : null}
                <p className="mt-1 text-xs text-muted">
                  {localize("Recorded by")}{" "}
                  {entry.actorName ?? localize("System")}
                  {entry.correlationId
                    ? localize.format(" · Ref {0}", [
                        entry.correlationId.slice(0, 8),
                      ])
                    : ""}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
