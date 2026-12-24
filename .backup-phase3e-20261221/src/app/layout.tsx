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
    default: "Weitrade — Rwanda's multi-vendor marketplace",
    template: "%s · Weitrade",
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  keywords: [
    "Rwanda marketplace",
    "online shopping Rwanda",
    "Kigali shops",
    "multi-vendor marketplace",
    "RWF",
    "Weitrade",
  ],
  openGraph: {
    type: "website",
    locale: "en_RW",
    siteName: siteConfig.name,
    title: "Weitrade — Rwanda's multi-vendor marketplace",
    description: siteConfig.description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Weitrade — Rwanda's multi-vendor marketplace",
    description: siteConfig.description,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#143f33",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${dmSans.variable} ${fraunces.variable}`}
    >
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
