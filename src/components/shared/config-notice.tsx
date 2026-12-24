import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { Info } from "lucide-react";

import { getPublicSupabaseConfig } from "@/lib/supabase/config";

/**
 * Shown only while Supabase keys are missing. It keeps the app honest: the
 * visual preview works, but accounts, shops and admin data are not connected.
 */
export function ConfigNotice() {
  const localize = translator(useLocale());

  if (getPublicSupabaseConfig()) return null;

  return (
    <div className="border-b border-warning-200 bg-warning-50 text-warning-700">
      <div className="container-page flex items-start gap-2.5 py-2.5 text-xs leading-relaxed sm:items-center sm:text-[0.8125rem]">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 sm:mt-0" />
        <p>
          <span className="font-semibold">{localize("Preview mode.")}</span>{" "}
          {localize(
            "Backend services are not connected yet, so accounts, shops and admin data are off. Copy",
          )}{" "}
          <code className="rounded bg-white/70 px-1 py-0.5 font-mono text-[0.7rem]">
            {localize(".env.example")}
          </code>{" "}
          {localize("to")}{" "}
          <code className="rounded bg-white/70 px-1 py-0.5 font-mono text-[0.7rem]">
            {localize(".env.local")}
          </code>
          {localize(", add your project keys and restart the app.")}
        </p>
      </div>
    </div>
  );
}
