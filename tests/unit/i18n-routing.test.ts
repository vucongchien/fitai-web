import { describe, expect, it } from "vitest";

import { matchAcceptLanguage, resolveLocale } from "@/shared/i18n/config";
import { isLocalizedPagePath, stripLocalePrefix, toLocalizedPath } from "@/shared/i18n/routing";

describe("resolveLocale", () => {
  it("uses a supported cookie", () => {
    expect(resolveLocale("vi", "en-US")).toBe("vi");
  });

  it("matches Accept-Language when cookie is absent and falls back to English for unsupported locales", () => {
    expect(resolveLocale(undefined, "vi-VN,vi;q=0.9")).toBe("vi");
    expect(resolveLocale("fr", null)).toBe("en");
  });
});

describe("matchAcceptLanguage", () => {
  it("picks the highest-weighted supported language", () => {
    expect(matchAcceptLanguage("fr;q=1, vi-VN;q=0.8, en;q=0.5")).toBe("vi");
    expect(matchAcceptLanguage("de, fr")).toBeNull();
    expect(matchAcceptLanguage(null)).toBeNull();
  });
});

describe("isLocalizedPagePath", () => {
  it.each(["/", "/home", "/guides/4-week-adaptive-roadmap", "/admin/login"])(
    "treats %s as a page",
    (path) => expect(isLocalizedPagePath(path)).toBe(true),
  );

  it.each([
    "/api/auth/logout",
    "/rpc/contracts.x/Y",
    "/auth/callback/google",
    "/_next/data/x",
    "/robots.txt",
    "/llms.txt",
    "/ort/ort.wasm.min.mjs",
    "/opengraph-image",
    "/en/guides/opengraph-image-kdwujv",
  ])("leaves %s alone", (path) => expect(isLocalizedPagePath(path)).toBe(false));
});

describe("locale prefixes", () => {
  it("maps public URLs onto the [locale] tree", () => {
    expect(toLocalizedPath("/", "vi")).toBe("/vi");
    expect(toLocalizedPath("/home", "en")).toBe("/en/home");
  });

  it("strips a typed locale prefix", () => {
    expect(stripLocalePrefix("/vi/home")).toBe("/home");
    expect(stripLocalePrefix("/en")).toBe("/");
    expect(stripLocalePrefix("/home")).toBeNull();
    expect(stripLocalePrefix("/envoy")).toBeNull();
  });
});
