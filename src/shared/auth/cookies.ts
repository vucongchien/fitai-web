interface AuthCookieOptionsInput {
  isProduction?: boolean;
  maxAge: number;
  domain?: string;
}

export const SESSION_COOKIE_NAMES = [
  "fitai_access_token",
  "fitai_refresh_token",
  "fitai_user_id",
  "fitai_user_name",
] as const;

export const OAUTH_COOKIE_NAMES = ["fitai_oauth_state", "fitai_oauth_popup"] as const;

export function createAuthCookieOptions({
  isProduction = process.env.NODE_ENV === "production",
  maxAge,
  domain = process.env.AUTH_COOKIE_DOMAIN?.trim() || (isProduction ? ".chien.id.vn" : undefined),
}: AuthCookieOptionsInput) {
  return {
    httpOnly: true as const,
    maxAge,
    path: "/" as const,
    sameSite: "lax" as const,
    secure: isProduction,
    ...(domain ? { domain } : {}),
  };
}

interface CookieSetter {
  set: (
    name: string,
    value: string,
    options?: ReturnType<typeof createAuthCookieOptions> & { expires?: Date },
  ) => unknown;
}

interface ResponseWithCookies {
  cookies: CookieSetter;
  headers: Headers;
}

function createExpiredAuthCookieOptions(options?: Omit<AuthCookieOptionsInput, "maxAge">) {
  return {
    ...createAuthCookieOptions({ ...options, maxAge: 0 }),
    expires: new Date(0),
  };
}

export function clearAuthCookie(
  cookieStore: CookieSetter,
  name: string,
  options?: Omit<AuthCookieOptionsInput, "maxAge">,
) {
  cookieStore.set(name, "", createExpiredAuthCookieOptions(options));
}

export function clearAuthCookies(
  cookieStore: CookieSetter,
  names: readonly string[],
  options?: Omit<AuthCookieOptionsInput, "maxAge">,
) {
  const expiredOptions = createExpiredAuthCookieOptions(options);
  for (const name of names) {
    cookieStore.set(name, "", expiredOptions);
  }
}

export function clearResponseAuthCookies(
  response: ResponseWithCookies,
  names: readonly string[],
  options?: Omit<AuthCookieOptionsInput, "maxAge">,
) {
  const expiredOptions = createExpiredAuthCookieOptions(options);
  const secureAttr = expiredOptions.secure ? "; Secure" : "";

  for (const name of names) {
    response.cookies.set(name, "", expiredOptions);
    // Also expire host-only cookies so legacy or non-domain cookies cannot linger alongside Domain cookies.
    if (expiredOptions.domain) {
      response.headers.append(
        "set-cookie",
        `${name}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax${secureAttr}`,
      );
    }
  }
}
