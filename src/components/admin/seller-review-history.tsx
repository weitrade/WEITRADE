import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { MessageSquareText } from "lucide-react";

import { SellerStatusBadge } from "@/components/shared/status-badge";
import type { SellerReviewNote } from "@/types/domain";

interface SellerReviewHistoryProps {
  notes: readonly SellerReviewNote[];
  title?: string;
  limit?: number;
}

/**
 * Append-only moderation decisions for a seller application, visible to the
 * applicant as "Weitrade review team" and to administrators with real names.
 */
export function SellerReviewHistory({
  notes,
  title = "Moderation notes",
  limit,
}: SellerReviewHistoryProps) {
  const localize = translator(useLocale());

  const visible = typeof limit === "number" ? notes.slice(0, limit) : notes;

  return (
    <section className="min-w-0">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
          <MessageSquareText aria-hidden="true" className="size-4" />
        </span>
        <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
          {localize(title)}
        </h2>
      </div>

      {visible.length === 0 ? (
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {localize(
            "No review decisions have been recorded for this application yet. Each approval, rejection or suspension, together with its written reason, is kept here.",
          )}
        </p>
      ) : (
        <ol className="mt-4 space-y-3">
          {visible.map((note) => (
            <li
              key={note.id}
              className="rounded-2xl border border-line bg-surface-muted/40 px-4 py-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SellerStatusBadge status={note.status} />
                <span className="text-xs text-muted">
                  {localize.date(note.createdAt, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">
                {note.note ||
                  localize("No written note was left for this decision.")}
              </p>
              <p className="mt-1.5 text-xs text-muted">
                {note.createdByName || localize("Weitrade review team")}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
