const CLAIM_TTL_MS = 10 * 60_000;

const claims = new Map<string, { source: string; expiresAt: number }>();

/** Lets the rewards screen and push show one celebration per badge between them. */
export const badgeAnnouncements = {
  /** True when no other source announced this badge recently. */
  claim(badgeCode: string, source: string): boolean {
    const now = Date.now();
    const current = claims.get(badgeCode);
    if (current && current.expiresAt > now && current.source !== source) {
      return false;
    }
    claims.set(badgeCode, { source, expiresAt: now + CLAIM_TTL_MS });
    return true;
  },
  /** Tests only. */
  reset() {
    claims.clear();
  },
};
