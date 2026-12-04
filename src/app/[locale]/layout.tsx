import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { Anybody, Inter, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";

import { AdminQueryProvider } from "@/features/admin/ui/admin-query-provider";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { LOCALE_METADATA, localeStaticParams } from "@/shared/i18n/config";
import { currentLocale } from "@/shared/i18n/server";
import { getSiteUrl, SITE_DESCRIPTION, SITE_NAME } from "@/shared/seo/site-config";
import { ToastContainer } from "@/shared/ui/toast/toast-container";
import { ToastProvider } from "@/shared/ui/toast/toast-context";

import "../globals.css";

const display = Anybody({
  axes: ["wdth"],
  display: "swap",
  fallback: ["Arial Narrow", "Arial", "sans-serif"],
  subsets: ["latin", "vietnamese"],
  variable: "--font-anybody",
});

const body = Inter({
  display: "swap",
  fallback: ["Arial", "sans-serif"],
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
});

const data = JetBrains_Mono({
  display: "swap",
  fallback: ["Consolas", "monospace"],
  subsets: ["latin", "vietnamese"],
  variable: "--font-jetbrains-mono",
});

export function generateStaticParams() {
  return localeStaticParams();
}

export async function generateMetadata(): Promise<Metadata> {
  const { ogLocale } = LOCALE_METADATA[await currentLocale()];
  return {
    metadataBase: new URL(getSiteUrl()),
    alternates: {
      types: {
        "application/rss+xml": [
          {
            url: "/feed.xml",
            title: "FITAI Open Movement Lab & Guides RSS",
          },
        ],
      },
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: SITE_NAME,
    },
    description: SITE_DESCRIPTION,
    icons: {
      icon: [{ url: "/icons/icon-192.png?v=2", sizes: "192x192", type: "image/png" }],
      shortcut: "/icons/icon-192.png?v=2",
      apple: "/icons/icon-192.png?v=2",
    },
    manifest: "/manifest.webmanifest",
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: "FITAI — Evidence-Based Adaptive Fitness & Form Coaching",
      description: SITE_DESCRIPTION,
      locale: ogLocale,
    },
    robots: {
      index: true,
      follow: true,
    },
    title: {
      default: SITE_NAME,
      template: "%s · FITAI",
    },
    twitter: {
      card: "summary_large_image",
      title: "FITAI — Evidence-Based Adaptive Fitness & Form Coaching",
      description: SITE_DESCRIPTION,
    },
  };
}

export const viewport: Viewport = {
  colorScheme: "light",
  initialScale: 1,
  themeColor: "#f7f8f6",
  viewportFit: "cover",
  width: "device-width",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      className={`${display.variable} ${body.variable} ${data.variable}`}
      lang={await currentLocale()}
    >
      <body data-design-direction="triple-lane" data-design-seed="4ff89157">
        <AdminQueryProvider>
          <I18nClientProvider namespaces={[]}>
            <ToastProvider>
              {children}
              <ToastContainer />
            </ToastProvider>
          </I18nClientProvider>
        </AdminQueryProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
