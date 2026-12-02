import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Inter, JetBrains_Mono } from "next/font/google";
import localFont from "next/font/local";
import { Suspense, type ReactNode } from "react";

import { AdminQueryProvider } from "@/features/admin/ui/admin-query-provider";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getSiteUrl, SITE_DESCRIPTION, SITE_NAME } from "@/shared/seo/site-config";
import { ToastContainer } from "@/shared/ui/toast/toast-container";
import { ToastProvider } from "@/shared/ui/toast/toast-context";

import "./globals.css";

const display = localFont({
  adjustFontFallback: false,
  display: "swap",
  fallback: ["Arial Narrow", "Arial", "sans-serif"],
  src: "../assets/fonts/anybody-latin-variable.woff2",
  variable: "--font-anybody",
  weight: "100 900",
});

const body = localFont({
  adjustFontFallback: false,
  display: "swap",
  fallback: ["Arial", "sans-serif"],
  src: "../assets/fonts/atkinson-hyperlegible-next-latin-variable.woff2",
  variable: "--font-atkinson",
  weight: "200 800",
});

const data = localFont({
  adjustFontFallback: false,
  display: "swap",
  fallback: ["Consolas", "monospace"],
  src: "../assets/fonts/atkinson-hyperlegible-mono-latin-variable.woff2",
  variable: "--font-atkinson-mono",
  weight: "200 800",
});

const viDisplay = Be_Vietnam_Pro({
  display: "swap",
  subsets: ["vietnamese"],
  variable: "--font-vi-display",
  weight: ["500", "600", "700", "800"],
});

const viBody = Inter({
  display: "swap",
  subsets: ["vietnamese"],
  variable: "--font-vi-body",
});

const viData = JetBrains_Mono({
  display: "swap",
  subsets: ["vietnamese"],
  variable: "--font-vi-data",
});

export const metadata: Metadata = {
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
    locale: "vi_VN",
    alternateLocale: ["en_US"],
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

export const viewport: Viewport = {
  colorScheme: "light",
  initialScale: 1,
  themeColor: "#f7f8f6",
  viewportFit: "cover",
  width: "device-width",
};

const LOCALE_SYNC_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )NEXT_LOCALE=(vi|en)(?:;|$)/);var l=m?m[1]:((navigator.language||"").toLowerCase().startsWith("en")?"en":"vi");document.documentElement.lang=l;}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      className={`${display.variable} ${body.variable} ${data.variable} ${viDisplay.variable} ${viBody.variable} ${viData.variable}`}
      lang="vi"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOCALE_SYNC_SCRIPT }} />
      </head>
      <body data-design-direction="triple-lane" data-design-seed="4ff89157">
        <AdminQueryProvider>
          <ToastProvider>
            <Suspense fallback={null}>
              <ScopedI18nProvider namespaces={["common"]}>
                {children}
                <ToastContainer />
              </ScopedI18nProvider>
            </Suspense>
          </ToastProvider>
        </AdminQueryProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
