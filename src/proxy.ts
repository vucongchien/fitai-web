import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import {
  clearResponseAuthCookies,
  createAuthCookieOptions,
  SESSION_COOKIE_NAMES,
} from "@/shared/auth/cookies";
import { refreshSessionTokens } from "@/shared/auth/refresh";
import { isBrandRole, parseJWTRole } from "@/shared/auth/session";
import { isPublicSoloInvitePath } from "@/shared/auth/solo-invite-redirect";
import { LOCALE_COOKIE_NAME, resolveLocale } from "@/shared/i18n/config";
import { isLocalizedPagePath, stripLocalePrefix, toLocalizedPath } from "@/shared/i18n/routing";
import { PARTNER_APPROVED_PARAM, PARTNER_DASHBOARD_PATH } from "@/shared/routing/partner";
import { detectSubdomain, resolveSubdomainRewrite } from "@/shared/routing/subdomain";

const STATIC_EXT_REGEX =
  /\.(ico|png|jpg|jpeg|svg|webp|gif|woff2?|ttf|css|m?js|map|wasm|onnx|webmanifest|mp4)$/i;

function getLoginUrl(request: NextRequest, effectivePathname: string) {
  if (effectivePathname === PARTNER_DASHBOARD_PATH) {
    return new URL("/partner/login", request.url);
  }

  const isAdminRoute = effectivePathname === "/admin" || effectivePathname.startsWith("/admin/");
  const loginUrl = new URL(isAdminRoute ? "/admin/login" : "/login", request.url);
  loginUrl.searchParams.set("redirect", request.nextUrl.pathname);
  return loginUrl;
}

/** Page URLs carry no locale; the proxy maps them onto the internal app/[locale] tree. */
function localizedRewrite(request: NextRequest, pathname: string): string | null {
  if (!isLocalizedPagePath(pathname)) {
    return null;
  }
  const locale = resolveLocale(
    request.cookies.get(LOCALE_COOKIE_NAME)?.value,
    request.headers.get("accept-language"),
  );
  return toLocalizedPath(pathname, locale);
}

// Rewrites to an internal path while keeping the query string the page reads.
function rewriteUrl(request: NextRequest, rewritePath: string): URL {
  const url = new URL(rewritePath, request.url);
  url.search = request.nextUrl.search;
  return url;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const unprefixed = isLocalizedPagePath(pathname) ? stripLocalePrefix(pathname) : null;
  if (unprefixed !== null) {
    const url = request.nextUrl.clone();
    url.pathname = unprefixed;
    return NextResponse.redirect(url);
  }

  const host = request.headers.get("host");
  const subdomain = detectSubdomain(host);
  const subdomainPath = resolveSubdomainRewrite(host, pathname);
  const routePath = subdomainPath ?? pathname;
  // Metadata image URLs keep the internal locale prefix; auth rules use the public path.
  const effectivePathname = stripLocalePrefix(routePath) ?? routePath;
  const rewritePath = localizedRewrite(request, routePath) ?? subdomainPath;

  let accessToken = request.cookies.get("fitai_access_token")?.value;
  const refreshToken = request.cookies.get("fitai_refresh_token")?.value;

  const isPublicRoute =
    (subdomain === "main" && effectivePathname === "/") ||
    effectivePathname === "/partner" ||
    effectivePathname === "/partner/login" ||
    isPublicSoloInvitePath(effectivePathname) ||
    effectivePathname === "/lab" ||
    effectivePathname.startsWith("/lab/") ||
    (process.env.NODE_ENV !== "production" &&
      (effectivePathname === "/test-ui" || effectivePathname === "/test-pose")) ||
    effectivePathname === "/guides" ||
    effectivePathname.startsWith("/guides/") ||
    effectivePathname === "/robots.txt" ||
    effectivePathname === "/sitemap.xml" ||
    effectivePathname === "/llms.txt" ||
    effectivePathname === "/llms-full.txt" ||
    effectivePathname === "/feed.xml" ||
    effectivePathname === "/knowledge.json" ||
    effectivePathname === "/fitai-indexnow-20261115.txt" ||
    effectivePathname.startsWith("/opengraph-image") ||
    effectivePathname.startsWith("/twitter-image") ||
    effectivePathname.startsWith("/login") ||
    effectivePathname === "/admin/login" ||
    effectivePathname.startsWith("/auth") ||
    effectivePathname.startsWith("/api/auth") ||
    effectivePathname.startsWith("/api/execution") ||
    effectivePathname.startsWith("/workouts/live/ai-12-exercises") ||
    effectivePathname.startsWith("/_next") ||
    effectivePathname.startsWith("/ort/") ||
    effectivePathname.startsWith("/models/") ||
    effectivePathname === "/favicon.ico" ||
    STATIC_EXT_REGEX.test(effectivePathname);

  const isTokenExpired = (token: string): boolean => {
    try {
      const part = token.split(".")[1];
      if (!part) return false;
      const base64 = part.replaceAll("-", "+").replaceAll("_", "/");
      const payload = JSON.parse(atob(base64)) as { exp?: number };
      if (typeof payload.exp !== "number") return false;
      return Date.now() >= payload.exp * 1000 - 30_000;
    } catch {
      return false;
    }
  };

  const forwardRequest = () =>
    rewritePath ? NextResponse.rewrite(rewriteUrl(request, rewritePath)) : NextResponse.next();

  const isSessionExpired = !accessToken || isTokenExpired(accessToken);
  // The role is fixed when a token is signed, so a newly approved brand needs a new token.
  const needsBrandRole =
    Boolean(refreshToken) &&
    effectivePathname === PARTNER_DASHBOARD_PATH &&
    request.nextUrl.searchParams.has(PARTNER_APPROVED_PARAM) &&
    !isBrandRole(parseJWTRole(accessToken));
  const needsRefresh = isSessionExpired || needsBrandRole;
  if (!isPublicRoute && needsRefresh) {
    if (refreshToken) {
      try {
        const refreshed = await refreshSessionTokens(refreshToken);

        const requestHeaders = new Headers(request.headers);
        const reqCookies = request.cookies.getAll();
        const updatedCookies = reqCookies.map((c) => {
          if (c.name === "fitai_access_token") {
            return `${c.name}=${refreshed.accessToken}`;
          }
          if (c.name === "fitai_refresh_token") {
            return `${c.name}=${refreshed.refreshToken}`;
          }
          return `${c.name}=${c.value}`;
        });

        if (!reqCookies.some((c) => c.name === "fitai_access_token")) {
          updatedCookies.push(`fitai_access_token=${refreshed.accessToken}`);
        }
        if (!reqCookies.some((c) => c.name === "fitai_refresh_token")) {
          updatedCookies.push(`fitai_refresh_token=${refreshed.refreshToken}`);
        }

        requestHeaders.set("cookie", updatedCookies.join("; "));

        const response = rewritePath
          ? NextResponse.rewrite(rewriteUrl(request, rewritePath), {
              request: {
                headers: requestHeaders,
              },
            })
          : NextResponse.next({
              request: {
                headers: requestHeaders,
              },
            });

        response.cookies.set(
          "fitai_access_token",
          refreshed.accessToken,
          createAuthCookieOptions({ maxAge: 60 * 15 }),
        );
        response.cookies.set(
          "fitai_refresh_token",
          refreshed.refreshToken,
          createAuthCookieOptions({ maxAge: 60 * 60 * 24 * 30 }),
        );

        return response;
      } catch (error) {
        console.warn("[proxy] Token refresh failed:", error);
        if (!isSessionExpired) {
          return forwardRequest();
        }
        if (pathname.startsWith("/rpc") || pathname.startsWith("/api/")) {
          const apiResponse = NextResponse.json(
            { code: "unauthenticated", message: "Session expired, re-authentication required" },
            { status: 401 },
          );
          clearResponseAuthCookies(apiResponse, SESSION_COOKIE_NAMES);
          return apiResponse;
        }

        const response = NextResponse.redirect(getLoginUrl(request, effectivePathname));
        clearResponseAuthCookies(response, SESSION_COOKIE_NAMES);
        return response;
      }
    }

    if (pathname.startsWith("/rpc") || pathname.startsWith("/api/")) {
      return NextResponse.json(
        { code: "unauthenticated", message: "Authentication required" },
        { status: 401 },
      );
    }

    return NextResponse.redirect(getLoginUrl(request, effectivePathname));
  }

  return forwardRequest();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots\\.txt$|\\.well-known/assetlinks\\.json$).*)",
  ],
};
