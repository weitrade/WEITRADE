import { getLocale } from "next-intl/server";
import { frFR, enUS } from "@clerk/localizations";
import { swKE } from "@/i18n/clerk-sw";
import { Preferences } from "@/components/preferences";
import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { DM_Sans, Fraunces, Manrope } from "next/font/google";

import { siteConfig } from "@/config/site";
import { getSiteUrl } from "@/lib/utils";

import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "Weitrade — Global marketplace",
    template: "%s · Weitrade",
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  keywords: [
    "international marketplace",
    "online shopping",
    "independent shops",
    "multi-vendor marketplace",
    "international marketplace",
    "Weitrade",
  ],
  openGraph: {
    type: "website",

    siteName: siteConfig.name,
    title: "Weitrade — Global marketplace",
    description: siteConfig.description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Weitrade — Global marketplace",
    description: siteConfig.description,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#041c49",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      className={`${manrope.variable} ${dmSans.variable} ${fraunces.variable}`}
    >
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <ClerkProvider
          localization={locale === "fr" ? frFR : locale === "sw" ? swKE : enUS}
        >
          <Preferences initialLocale={locale}>{children}</Preferences>
        </ClerkProvider>
      </body>
    </html>
  );
}
