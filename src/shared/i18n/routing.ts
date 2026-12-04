import { isAppLocale, type AppLocale } from "./config";

const NON_PAGE_PREFIXES = ["/_next", "/api", "/rpc", "/auth"];

const METADATA_IMAGE_SEGMENT = /^(opengraph-image|twitter-image|icon|apple-icon)(-|$)/;

/** Pages live under app/[locale]; files, route handlers and metadata images do not. */
export function isLocalizedPagePath(pathname: string): boolean {
  const lastSegment = pathname.slice(pathname.lastIndexOf("/") + 1);
  if (lastSegment.includes(".") || METADATA_IMAGE_SEGMENT.test(lastSegment)) {
    return false;
  }
  return !NON_PAGE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** Internal path of a public page URL: "/home" -> "/en/home", "/" -> "/en". */
export function toLocalizedPath(pathname: string, locale: AppLocale): string {
  return pathname === "/" ? `/${locale}` : `/${locale}${pathname}`;
}

/** Public URL for a path typed with a locale prefix, or null when it has none. */
export function stripLocalePrefix(pathname: string): string | null {
  const [, first = "", ...rest] = pathname.split("/");
  if (!isAppLocale(first)) {
    return null;
  }
  return `/${rest.join("/")}`;
}
