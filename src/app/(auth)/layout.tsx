import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { Logo } from "@/components/ui/logo";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const localize = translator(useLocale());

  return (
    <div className="hero-wash relative flex min-h-screen flex-col overflow-hidden">
      <div
        aria-hidden="true"
        className="dot-grid pointer-events-none absolute inset-0 opacity-35 [mask-image:radial-gradient(ellipse_at_top,black,transparent_68%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-24 size-80 rounded-full bg-accent-200/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 bottom-10 size-80 rounded-full bg-brand-200/40 blur-3xl"
      />
      <a href="#main-content" className="skip-link">
        {localize("Skip to main content")}
      </a>

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <p className="hidden text-xs font-medium text-muted sm:block">
          {localize("Secure Weitrade accounts")}
        </p>
      </header>

      <main
        id="main-content"
        className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-2 sm:px-6 lg:pb-16"
      >
        {children}
      </main>

      <p className="relative z-10 pb-6 text-center text-xs text-muted">
        © {new Date().getFullYear()}{" "}
        {localize("Weitrade · Global marketplace")}
      </p>
    </div>
  );
}
