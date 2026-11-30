/** FitCoins paid for the first workout share of a day (gym-companion `EARN_SHARE`). */
export const SHARE_COIN_REWARD = 5;

interface LedgerLine {
  reason: string;
  activityDate: string;
}

/** The wallet caps the share reward per UTC day, matching the backend's activity date. */
export function claimedShareRewardOn(entries: readonly LedgerLine[], now: Date): boolean {
  const today = now.toISOString().slice(0, 10);
  return entries.some((e) => e.reason === "EARN_SHARE" && e.activityDate === today);
}
