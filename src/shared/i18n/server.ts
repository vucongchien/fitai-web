import { locale } from "next/root-params";

import { DEFAULT_LOCALE, isAppLocale, type AppLocale } from "./config";

/** Locale of the page being rendered, read from the root [locale] segment. */
export async function currentLocale(): Promise<AppLocale> {
  const value = await locale();
  return isAppLocale(value) ? value : DEFAULT_LOCALE;
}
