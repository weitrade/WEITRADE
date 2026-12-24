import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { ConfigNotice } from "@/components/shared/config-notice";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export default function PublicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const localize = translator(useLocale());

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main-content" className="skip-link">
        {localize("Skip to main content")}
      </a>
      <SiteHeader />
      <ConfigNotice />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
