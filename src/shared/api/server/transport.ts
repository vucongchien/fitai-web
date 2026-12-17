import type { Interceptor } from "@connectrpc/connect";
import { createConnectTransport } from "@connectrpc/connect-web";
import { cookies, headers } from "next/headers";

import type { AppLocale } from "@/shared/i18n/config";
import { DEFAULT_LOCALE, LOCALE_COOKIE_NAME, resolveLocale } from "@/shared/i18n/config";

const traceInterceptor: Interceptor = (next) => async (request) => {
  request.header.set("x-fitai-request-id", crypto.randomUUID());
  return next(request);
};

async function resolveRequestLocale(explicitLocale?: AppLocale): Promise<AppLocale> {
  if (explicitLocale) {
    return explicitLocale;
  }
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

export function createServerTransport(accessToken?: string, locale?: AppLocale) {
  const baseUrl = process.env.FITAI_RPC_URL;
  if (!baseUrl) {
    throw new Error("FITAI_RPC_URL is not configured.");
  }

  const authInterceptor: Interceptor = (next) => async (request) => {
    if (accessToken) {
      request.header.set("authorization", `Bearer ${accessToken}`);
    }
    return next(request);
  };

  const localeInterceptor: Interceptor = (next) => async (request) => {
    if (!request.header.has("x-locale")) {
      request.header.set("x-locale", await resolveRequestLocale(locale));
    }
    return next(request);
  };

  return createConnectTransport({
    baseUrl,
    interceptors: [traceInterceptor, authInterceptor, localeInterceptor],
    useBinaryFormat: true,
  });
}
