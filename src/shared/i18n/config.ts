export const SUPPORTED_LOCALES = ["en", "vi"] as const;

export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = "en";

export const LOCALE_COOKIE_NAME = "NEXT_LOCALE";

/** Off until every area is translated: hides the switcher and ignores Accept-Language. */
export const LOCALE_SWITCHING_ENABLED = false;

interface LocaleMeta {
  nativeLabel: string;
  englishLabel: string;
  ogLocale: string;
}

export const LOCALE_METADATA: Record<AppLocale, LocaleMeta> = {
  en: { nativeLabel: "English", englishLabel: "English", ogLocale: "en_US" },
  vi: { nativeLabel: "Tiếng Việt", englishLabel: "Vietnamese", ogLocale: "vi_VN" },
};

/** One static render per locale for routes under app/[locale]. */
export function localeStaticParams(): { locale: AppLocale }[] {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === "string" && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/** Highest-weighted supported language in an Accept-Language header, or null. */
export function matchAcceptLanguage(acceptLanguage: string | null | undefined): AppLocale | null {
  if (!acceptLanguage) {
    return null;
  }
  const ranked = acceptLanguage
    .split(",")
    .map((part) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      const weight = q ? Number.parseFloat(q.trim().slice(2)) : 1;
      return { base: tag.trim().toLowerCase().split("-")[0], weight };
    })
    .filter((entry) => Number.isFinite(entry.weight) && entry.weight > 0)
    .sort((a, b) => b.weight - a.weight);
  return ranked.map((entry) => entry.base).find(isAppLocale) ?? null;
}

/** Cookie wins, then the browser language (once switching is enabled), then the default. */
export function resolveLocale(
  cookieValue: string | null | undefined,
  acceptLanguage: string | null | undefined,
): AppLocale {
  if (isAppLocale(cookieValue)) {
    return cookieValue;
  }
  return (LOCALE_SWITCHING_ENABLED && matchAcceptLanguage(acceptLanguage)) || DEFAULT_LOCALE;
}
