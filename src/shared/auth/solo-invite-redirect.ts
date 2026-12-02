const INVITE_CODE = /^[A-HJ-NP-Z2-9]{8}$/i;
const INVITE_PREFIX = "/challenge/invite/";

export const INVITE_REDIRECT_COOKIE = "fitai_post_login_redirect";

export function parseInviteCode(value: unknown): string | undefined {
  return typeof value === "string" && value.length === 8 && INVITE_CODE.test(value)
    ? value.toUpperCase()
    : undefined;
}

export function invitePath(code: string): string {
  return `${INVITE_PREFIX}${code}`;
}

export function safeInternalRedirect(input: unknown): string | undefined {
  if (typeof input !== "string" || !input.toLowerCase().startsWith(INVITE_PREFIX)) return undefined;
  const code = parseInviteCode(input.slice(INVITE_PREFIX.length));
  return code ? invitePath(code) : undefined;
}

export function isPublicSoloInvitePath(pathname: string): boolean {
  const invitePath = pathname.replace(/\/opengraph-image(?:-[a-z0-9]+)?(?:\.png)?$/i, "");
  return Boolean(safeInternalRedirect(invitePath));
}
