import { cookies, headers } from "next/headers";

import { DEFAULT_LOCALE, LOCALE_COOKIE_NAME, resolveLocale, type AppLocale } from "./config";

/** Resolve active locale from request cookies/headers with safe fallback outside request scope. */
export async function getRequestLocale(): Promise<AppLocale> {
  try {
    const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
    return resolveLocale(
      cookieStore.get(LOCALE_COOKIE_NAME)?.value,
      headerStore.get("accept-language"),
    );
  } catch {
    return DEFAULT_LOCALE;
  }
}
