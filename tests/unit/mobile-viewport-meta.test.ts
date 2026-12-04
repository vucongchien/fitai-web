import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/local", () => ({ default: () => ({ variable: "--font-mock" }) }));

vi.mock("next/font/google", () => {
  const font = () => ({ variable: "--font-mock" });
  return { Anybody: font, Inter: font, JetBrains_Mono: font };
});

vi.mock("@/shared/i18n/server", () => ({ currentLocale: async () => "en" }));
vi.mock("@/shared/i18n/client-provider", () => ({ I18nClientProvider: () => null }));

// Mock CSS imports
vi.mock("@/app/globals.css", () => ({}));

describe("Mobile Viewport & Metadata Configuration", () => {
  it("exports viewport with viewportFit cover and initialScale 1 for mobile notch/home-bar support", async () => {
    const { viewport } = await import("@/app/[locale]/layout");

    expect(viewport).toBeDefined();
    expect(viewport.width).toBe("device-width");
    expect(viewport.viewportFit).toBe("cover");
    expect(viewport.initialScale).toBe(1);
    expect(viewport.themeColor).toBe("#f7f8f6");
  });

  it("exports metadata with appleWebApp and apple touch icons for standalone iOS PWA", async () => {
    const { generateMetadata } = await import("@/app/[locale]/layout");
    const metadata = await generateMetadata();

    expect(metadata).toBeDefined();
    expect(metadata.manifest).toBe("/manifest.webmanifest");
    expect(metadata.appleWebApp).toEqual({
      capable: true,
      statusBarStyle: "default",
      title: "FITAI",
    });
    expect(metadata.icons).toEqual({
      icon: [{ url: "/icons/icon-192.png?v=2", sizes: "192x192", type: "image/png" }],
      shortcut: "/icons/icon-192.png?v=2",
      apple: "/icons/icon-192.png?v=2",
    });
    expect(metadata.openGraph?.locale).toBe("en_US");
  });
});
