"use client";
import { NextIntlClientProvider } from "next-intl";
import { useRouter } from "next/navigation";
import { translator } from "@/i18n/translate";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Globe2, Sun, Moon } from "lucide-react";
import { currencies, convertedMinor, money } from "@/lib/markets";
type Feed = { rates: Record<string, number>; time_last_update_unix: number };
const Context = createContext<{ lang: string; currency: string; feed?: Feed }>({
  lang: "en",
  currency: "",
});
export function useText() {
  const { lang } = useContext(Context);
  return translator(lang);
}
export function T({ id }: { id: string }) {
  const t = useText();
  if (id.startsWith("Welcome back, ")) return t("Welcome back") + id.slice(12);
  if (id.startsWith("Welcome, ")) return t("Welcome") + id.slice(7);
  return t(id);
}
export function Estimate({
  rows,
}: {
  rows: { currency: string; value: number }[];
}) {
  const { currency, feed } = useContext(Context);
  if (!currency || !feed || rows.every((r) => r.currency === currency))
    return null;
  const result = convertedMinor(rows, currency, feed.rates);
  return result == null ? null : (
    <span className="block wrap-anywhere text-xs font-medium leading-relaxed">
      ≈ {money(result, currency)} · <T id="Estimate" />
    </span>
  );
}
export function SearchInput({
  hint,
  ...props
}: React.ComponentProps<"input"> & { hint: string }) {
  const t = useText();
  return <input {...props} aria-label={t(hint)} placeholder={t(hint)} />;
}
export function Preferences({
  children,
  initialLocale = "en",
}: {
  children: ReactNode;
  initialLocale?: string;
}) {
  const router = useRouter();
  const [lang, setLang] = useState(initialLocale),
    [currency, setCurrency] = useState(""),
    [dark, setDark] = useState(false);
  const [feed, setFeed] = useState<Feed>(),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    function init() {
      try {
        const l = localStorage.getItem("wt-lang") ?? "en",
          c = localStorage.getItem("wt-fx") ?? "";
        if (!document.cookie.includes("wt-lang=") && ["fr", "sw"].includes(l)) {
          document.cookie =
            "wt-lang=" + l + "; Path=/; Max-Age=31536000; SameSite=Lax";
          setLang(l);
          router.refresh();
        }
        if (currencies.includes(c)) setCurrency(c);
        setDark(localStorage.getItem("wt-theme") === "night");
      } catch {}
    }
    init();
  }, [router]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.classList.toggle("night", dark);
  }, [lang, dark]);
  const enabled = !!currency;
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    async function load() {
      try {
        const response = await fetch("https://open.er-api.com/v6/latest/USD", {
          referrerPolicy: "no-referrer",
          signal: AbortSignal.timeout(9000),
        });
        const data = await response.json();
        if (
          !response.ok ||
          data.result !== "success" ||
          !Number.isFinite(data.time_last_update_unix) ||
          Date.now() - data.time_last_update_unix * 1000 > 72 * 3600000 ||
          !data.rates?.USD
        )
          throw Error();
        if (live) {
          setFeed(data);
          setFailed(false);
        }
      } catch {
        if (live) {
          setFailed(true);
          setFeed(undefined);
        }
      }
    }
    load();
    const timer = setInterval(load, 86400000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [enabled]);
  function save(key: string, v: string) {
    try {
      localStorage.setItem("wt-" + key, v);
    } catch {}
  }
  return (
    <NextIntlClientProvider
      locale={lang}
      messages={{}}
      timeZone="Africa/Kigali"
    >
      <Context.Provider value={{ lang, currency, feed }}>
        <div className="border-b border-line bg-surface-muted text-ink">
          <div className="container-page flex flex-wrap items-center justify-end gap-x-2 text-xs font-semibold">
            {currency && (
              <span className="mr-auto py-1 font-normal">
                {failed ? (
                  <T id="Rates unavailable" />
                ) : feed ? (
                  new Date(feed.time_last_update_unix * 1000)
                    .toISOString()
                    .slice(0, 10)
                ) : (
                  "…"
                )}{" "}
                ·{" "}
                <a
                  className="underline"
                  href="https://www.exchangerate-api.com"
                >
                  Rates by Exchange Rate API
                </a>
              </span>
            )}
            <label className="flex items-center gap-1">
              <Globe2 size={14} />
              <span className="sr-only">
                <T id="Language" />
              </span>
              <select
                className="h-10 max-w-24 bg-transparent"
                value={lang}
                onChange={(e) => {
                  save("lang", e.target.value);
                  document.cookie =
                    "wt-lang=" +
                    e.target.value +
                    "; Path=/; Max-Age=31536000; SameSite=Lax";
                  setLang(e.target.value);
                  router.refresh();
                }}
              >
                <option value="en">English</option>
                <option value="fr">Français</option>
                <option value="sw">Kiswahili</option>
              </select>
            </label>
            <label>
              <span className="sr-only">
                <T id="Currency" />
              </span>
              <select
                className="h-10 max-w-24 bg-transparent"
                value={currency}
                onChange={(e) => {
                  save("fx", e.target.value);
                  setCurrency(e.target.value);
                }}
              >
                <option value="">
                  <T id="Original" />
                </option>
                {currencies.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="grid size-10 place-items-center rounded-full hover:bg-brand-100"
              onClick={() => {
                save("theme", dark ? "day" : "night");
                setDark(!dark);
              }}
            >
              {dark ? <Sun size={17} /> : <Moon size={17} />}
              <span className="sr-only">
                <T id={dark ? "Light mode" : "Dark mode"} />
              </span>
            </button>
          </div>
        </div>
        {children}
      </Context.Provider>
    </NextIntlClientProvider>
  );
}
