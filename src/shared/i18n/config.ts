export const SUPPORTED_LOCALES = ["vi", "en"] as const;

export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = "vi";

export const LOCALE_COOKIE_NAME = "NEXT_LOCALE";

export interface LocaleMeta {
  code: AppLocale;
  nativeLabel: string;
  bcp47: string;
}

export const LOCALE_METADATA: Record<AppLocale, LocaleMeta> = {
  vi: {
    code: "vi",
    nativeLabel: "Tiếng Việt",
    bcp47: "vi-VN",
  },
  en: {
    code: "en",
    nativeLabel: "English",
    bcp47: "en-US",
  },
};

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === "string" && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/** Parse the first supported BCP 47 tag from an Accept-Language header. */
export function matchAcceptLanguage(acceptLanguage?: string | null): AppLocale | null {
  if (!acceptLanguage) {
    return null;
  }

  const candidates = acceptLanguage
    .split(",")
    .map((part) => {
      const [rawTag, ...params] = part.trim().split(";");
      const qParam = params.find((p) => p.trim().startsWith("q="));
      const parsedQ = qParam ? Number.parseFloat(qParam.trim().slice(2)) : 1;
      const weight = Number.isFinite(parsedQ) ? parsedQ : 0;
      const baseTag = rawTag?.trim().toLowerCase().split("-")[0] ?? "";
      return { baseTag, weight };
    })
    .filter((entry) => entry.baseTag.length > 0 && entry.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  for (const candidate of candidates) {
    if (isAppLocale(candidate.baseTag)) {
      return candidate.baseTag;
    }
  }

  return null;
}

export function resolveLocale(
  cookieValue?: string | null,
  acceptLanguage?: string | null,
): AppLocale {
  if (isAppLocale(cookieValue)) {
    return cookieValue;
  }
  const fromHeader = matchAcceptLanguage(acceptLanguage);
  if (fromHeader) {
    return fromHeader;
  }
  return DEFAULT_LOCALE;
}
