import type { Metadata } from "next";
import { createTranslator } from "next-intl";
import { cookies, headers } from "next/headers";

import type { TaxonomyTranslator } from "@/shared/lib/taxonomy";

import { DEFAULT_LOCALE, LOCALE_COOKIE_NAME, resolveLocale, type AppLocale } from "./config";
import { loadNamespaceMessages } from "./load-messages";

/** Resolve active locale from request cookies/headers with safe fallback outside request scope. */
export async function getRequestLocale(): Promise<AppLocale> {
  try {
    const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
    return resolveLocale(
      cookieStore.get(LOCALE_COOKIE_NAME)?.value,
      headerStore.get("accept-language"),
    );
  } catch (error) {
    if (error instanceof Error && /outside a request scope/i.test(error.message)) {
      return DEFAULT_LOCALE;
    }
    throw error;
  }
}

/** Build localized page Metadata from messages/{locale}/common.json under `common.meta`. */
export async function getLocalizedMetadata(
  titleKey: string,
  descriptionKey?: string,
): Promise<Metadata> {
  const locale = await getRequestLocale();
  const messages = await loadNamespaceMessages(locale, ["common"]);
  const t = createTranslator({
    locale,
    messages,
    namespace: "common",
  }) as {
    (key: string): string;
    has(key: string): boolean;
  };

  const title = t.has(`meta.${titleKey}`) ? t(`meta.${titleKey}`) : undefined;
  const description =
    descriptionKey && t.has(`meta.${descriptionKey}`) ? t(`meta.${descriptionKey}`) : undefined;

  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
  };
}

/** Build a server-side taxonomy translator backed by messages/{locale}/common.json. */
export async function getTaxonomyTranslator(locale?: AppLocale): Promise<TaxonomyTranslator> {
  const resolvedLocale = locale ?? (await getRequestLocale());
  const messages = await loadNamespaceMessages(resolvedLocale, ["common"]);
  const t = createTranslator({
    locale: resolvedLocale,
    messages,
    namespace: "common",
  }) as {
    (key: string): string;
    has(key: string): boolean;
  };

  return (code: string) => {
    const key = `taxonomy.${code}`;
    return t.has(key) ? t(key) : code;
  };
}
