import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { Anybody } from "next/font/google";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import { AdminQueryProvider } from "@/features/admin/ui/admin-query-provider";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { LOCALE_METADATA, localeStaticParams } from "@/shared/i18n/config";
import { currentLocale } from "@/shared/i18n/server";
import { getSiteUrl, SITE_DESCRIPTION, SITE_NAME } from "@/shared/seo/site-config";
import { ToastContainer } from "@/shared/ui/toast/toast-container";
import { ToastProvider } from "@/shared/ui/toast/toast-context";

import "../globals.css";

const display = localFont({
  adjustFontFallback: false,
  display: "swap",
  fallback: ["Arial Narrow", "Arial", "sans-serif"],
  src: "../../assets/fonts/anybody-latin-variable.woff2",
  variable: "--font-anybody",
  weight: "100 900",
});

const body = localFont({
  adjustFontFallback: false,
  display: "swap",
  fallback: ["Arial", "sans-serif"],
  src: "../../assets/fonts/atkinson-hyperlegible-next-latin-variable.woff2",
  variable: "--font-atkinson",
  weight: "200 800",
});

const data = localFont({
  adjustFontFallback: false,
  display: "swap",
  fallback: ["Consolas", "monospace"],
  src: "../../assets/fonts/atkinson-hyperlegible-mono-latin-variable.woff2",
  variable: "--font-atkinson-mono",
  weight: "200 800",
});

// The brand fonts above are Latin-only; Vietnamese pages swap to these in tokens.css.
// size-adjust matches the Atkinson x-height (0.496 em) so text keeps its size across locales.
const displayVi = Anybody({
  axes: ["wdth"],
  display: "swap",
  preload: false,
  subsets: ["latin", "vietnamese"],
  variable: "--font-anybody-vi",
});

const bodyVi = localFont({
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "90.8%" }],
  display: "swap",
  fallback: ["Arial", "sans-serif"],
  preload: false,
  src: "../../assets/fonts/inter-latin-vietnamese-variable.woff2",
  variable: "--font-inter",
  weight: "100 900",
});

const dataVi = localFont({
  adjustFontFallback: false,
  declarations: [{ prop: "size-adjust", value: "90.2%" }],
  display: "swap",
  fallback: ["Consolas", "monospace"],
  preload: false,
  src: "../../assets/fonts/jetbrains-mono-latin-vietnamese-variable.woff2",
  variable: "--font-jetbrains-mono",
  weight: "100 800",
});

const FONT_CLASSES = {
  en: `${display.variable} ${body.variable} ${data.variable}`,
  vi: `${display.variable} ${body.variable} ${data.variable} ${displayVi.variable} ${bodyVi.variable} ${dataVi.variable}`,
};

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
  const locale = await currentLocale();
  return (
    <html className={FONT_CLASSES[locale]} lang={locale}>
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
