/** How long after a profile change a missing menu still counts as being prepared. */
export const MENU_PREPARING_MS = 2 * 60_000;

export type TodayMenuState = "ready" | "incomplete" | "preparing" | "missing";

export function todayMenuState({
  hasMenu,
  missingForMenu,
  profileUpdatedAt,
  now,
}: {
  hasMenu: boolean;
  missingForMenu: readonly string[];
  profileUpdatedAt: string;
  now: number;
}): TodayMenuState {
  if (hasMenu) {
    return "ready";
  }
  if (missingForMenu.length > 0) {
    return "incomplete";
  }
  const updated = Date.parse(profileUpdatedAt);
  return Number.isFinite(updated) && now - updated < MENU_PREPARING_MS ? "preparing" : "missing";
}
