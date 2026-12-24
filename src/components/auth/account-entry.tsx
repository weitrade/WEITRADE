import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { SignIn, SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Suspense } from "react";
import { Logo } from "@/components/ui/logo";
import { MarketPoster } from "./auth-aside";

const appearance = {
  variables: {
    colorPrimary: "#0751bf",
    colorForeground: "#041c49",
    colorMutedForeground: "#526582",
    colorBackground: "#ffffff",
    colorInputBackground: "#f5f9ff",
    borderRadius: "0.9rem",
    fontFamily: "var(--font-manrope), sans-serif",
  },
  elements: {
    rootBox: "w-full max-w-full",
    cardBox: "w-full max-w-full rounded-panel shadow-soft border border-line",
    card: "w-full min-w-0",
    headerTitle: "font-display tracking-tight text-brand-950",
    formButtonPrimary: "min-h-11 rounded-full font-bold",
    formFieldInput: "min-h-11 text-base",
    socialButtonsBlockButton: "min-h-11",
    footerActionLink: "font-bold text-brand-800",
  },
};

export function AccountEntry({ register = false }: { register?: boolean }) {
  const localize = translator(useLocale());

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-4 sm:px-8">
      <a href="#main-content" className="skip-link">
        {localize("Skip to main content")}
      </a>
      <header className="flex flex-wrap items-center justify-between gap-2 py-5 sm:py-7">
        <Logo />
        <Link className="market-link" href="/">
          <ArrowLeft size={16} /> {localize("Marketplace")}
        </Link>
      </header>
      <main
        id="main-content"
        className="my-auto grid items-center gap-5 py-3 lg:grid-cols-[1.08fr_1fr] lg:gap-10"
      >
        <div className="hidden lg:block">
          <MarketPoster
            title={
              register
                ? localize("One account for")
                : localize("Welcome back to")
            }
            accent={register ? "both sides of the market." : "Weitrade."}
          >
            {register
              ? localize(
                  "Discover products and apply to open your own storefront with the same account.",
                )
              : localize(
                  "Follow your orders, reply to messages and pick up where you left off.",
                )}
          </MarketPoster>
        </div>
        <div className="mx-auto w-full min-w-0 max-w-[27rem]">
          <h1 className="mb-5 text-center font-display text-3xl font-bold tracking-tight text-brand-950 lg:hidden">
            {register ? localize("Join Weitrade") : localize("Welcome back")}
          </h1>
          <Suspense
            fallback={
              <p role="status">
                <Translation id="Loading account options…" />
              </p>
            }
          >
            {register ? (
              <SignUp
                appearance={appearance}
                fallbackRedirectUrl="/post-auth"
                signInUrl="/sign-in"
                signInFallbackRedirectUrl="/post-auth"
                oidcPrompt="select_account"
              />
            ) : (
              <SignIn
                appearance={appearance}
                fallbackRedirectUrl="/post-auth"
                signUpUrl="/sign-up"
                signUpFallbackRedirectUrl="/post-auth"
                oidcPrompt="select_account"
              />
            )}
          </Suspense>
        </div>
      </main>
      <footer className="py-6 text-center text-xs text-muted">
        © {new Date().getFullYear()}{" "}
        {localize("Weitrade · Global marketplace")}
      </footer>
    </div>
  );
}
