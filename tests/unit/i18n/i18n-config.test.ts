import { describe, expect, it } from "vitest";

import {
  DEFAULT_LOCALE,
  isAppLocale,
  matchAcceptLanguage,
  resolveLocale,
  SUPPORTED_LOCALES,
} from "@/shared/i18n/config";
import { I18N_NAMESPACES, loadNamespaceMessages } from "@/shared/i18n/load-messages";

function collectKeys(record: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(record)
    .flatMap(([key, value]) => {
      const fullKey = prefix ? `${prefix}.${key}` : key;
      if (value && typeof value === "object" && !Array.isArray(value)) {
        return collectKeys(value as Record<string, unknown>, fullKey);
      }
      return [fullKey];
    })
    .sort();
}

describe("i18n config", () => {
  it("validates supported locales", () => {
    expect(isAppLocale("vi")).toBe(true);
    expect(isAppLocale("en")).toBe(true);
    expect(isAppLocale("ja")).toBe(false);
    expect(isAppLocale(null)).toBe(false);
  });

  it("parses Accept-Language with q weights and regional tags", () => {
    expect(matchAcceptLanguage("en-US,en;q=0.9,vi;q=0.8")).toBe("en");
    expect(matchAcceptLanguage("fr-FR,fr;q=0.9,vi-VN;q=0.7")).toBe("vi");
    expect(matchAcceptLanguage("ja-JP,ko;q=0.8")).toBeNull();
    expect(matchAcceptLanguage(null)).toBeNull();
  });

  it("resolves locale with priority cookie > Accept-Language > default", () => {
    expect(resolveLocale("en", "vi-VN,vi;q=0.9")).toBe("en");
    expect(resolveLocale("invalid", "en-GB,en;q=0.9")).toBe("en");
    expect(resolveLocale(undefined, "ja-JP")).toBe(DEFAULT_LOCALE);
  });
});

describe("loadNamespaceMessages", () => {
  it("loads only the requested namespaces for the active locale", async () => {
    const commonOnly = await loadNamespaceMessages("vi", ["common"]);
    expect(Object.keys(commonOnly)).toEqual(["common"]);

    const settingsOnly = await loadNamespaceMessages("en", ["settings"]);
    expect(Object.keys(settingsOnly)).toEqual(["settings"]);
  });

  it("keeps identical translation keys across all supported locales", async () => {
    const dictionaries = await Promise.all(
      SUPPORTED_LOCALES.map(async (locale) => ({
        locale,
        messages: await loadNamespaceMessages(locale, I18N_NAMESPACES),
      })),
    );

    const baseline = collectKeys(dictionaries[0].messages);
    for (const entry of dictionaries.slice(1)) {
      expect(collectKeys(entry.messages)).toEqual(baseline);
    }
  });
});
