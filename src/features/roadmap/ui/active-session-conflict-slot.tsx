import { ActiveSessionConflictBanner } from "@/features/roadmap/ui/active-session-conflict-banner";
import { startedBeforeMatch } from "@/features/solo-match/domain/match-state";
import { getChallengeLobbyData } from "@/features/solo-match/server/get-challenge-page-data";
import {
  ACTIVE_SESSION_CONFLICT,
  liveSessionHref,
  parseAfterCancelHref,
} from "@/features/workout/model/active-session-conflict";
import { getActiveWorkoutSession } from "@/features/workout/server/get-active-workout-session";

// The open session blocks every new workout, so show it unless the user is simply mid-duel.
export async function ActiveSessionConflictSlot({
  searchParams,
}: {
  searchParams: Promise<{ conflict?: string; next?: string }>;
}) {
  const [{ conflict, next }, state] = await Promise.all([searchParams, getActiveWorkoutSession()]);
  const redirectedHere = conflict === ACTIVE_SESSION_CONFLICT;
  if (state.status === "active") {
    const { activeMatch } = await getChallengeLobbyData();
    const inMatch = activeMatch && !startedBeforeMatch(state.startedAtMs, activeMatch);
    if (inMatch && !redirectedHere) return null;
    return (
      <ActiveSessionConflictBanner
        key={state.sessionId}
        sessionId={state.sessionId}
        continueHref={
          inMatch
            ? `/challenge/${encodeURIComponent(activeMatch.matchId)}`
            : liveSessionHref(state.planId)
        }
        afterCancelHref={redirectedHere ? parseAfterCancelHref(next) : undefined}
      />
    );
  }
  if (state.status === "error" && redirectedHere) {
    return (
      <output className="mb-4 block text-sm text-[var(--color-danger)]">{state.message}</output>
    );
  }
  return null;
}
