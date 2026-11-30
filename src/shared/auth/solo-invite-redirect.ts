const INVITE_PATH = /^\/challenge\/invite\/([A-HJ-NP-Z2-9]{8})$/i;

export const INVITE_REDIRECT_COOKIE = "fitai_post_login_redirect";

export function safeInternalRedirect(input: unknown): string | undefined {
  if (typeof input !== "string") return undefined;
  const code = INVITE_PATH.exec(input)?.[1];
  return code ? `/challenge/invite/${code.toUpperCase()}` : undefined;
}

export function isPublicSoloInvitePath(pathname: string): boolean {
  const invitePath = pathname.replace(/\/opengraph-image(?:-[a-z0-9]+)?(?:\.png)?$/i, "");
  return Boolean(safeInternalRedirect(invitePath));
}
