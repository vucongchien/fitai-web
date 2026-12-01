import type { Interceptor } from "@connectrpc/connect";
import { createConnectTransport } from "@connectrpc/connect-web";

import { LOCALE_METADATA, type AppLocale } from "@/shared/i18n/config";
import { getRequestLocale } from "@/shared/i18n/server";

const traceInterceptor: Interceptor = (next) => async (request) => {
  request.header.set("x-fitai-request-id", crypto.randomUUID());
  return next(request);
};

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
    if (!request.header.has("accept-language")) {
      const resolvedLocale = locale ?? (await getRequestLocale());
      request.header.set("accept-language", LOCALE_METADATA[resolvedLocale].bcp47);
    }
    return next(request);
  };

  return createConnectTransport({
    baseUrl,
    interceptors: [traceInterceptor, authInterceptor, localeInterceptor],
    useBinaryFormat: true,
  });
}
