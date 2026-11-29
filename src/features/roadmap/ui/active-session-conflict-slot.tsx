import { ActiveSessionConflictBanner } from "@/features/roadmap/ui/active-session-conflict-banner";
import { getActiveWorkoutSession } from "@/features/workout/server/get-active-workout-session";

const ACTIVE_SESSION_CONFLICT = "active_session";

// Looks up the open session only when the start flow redirected here with a conflict.
export async function ActiveSessionConflictSlot({
  searchParams,
}: {
  searchParams: Promise<{ conflict?: string }>;
}) {
  const { conflict } = await searchParams;
  if (conflict !== ACTIVE_SESSION_CONFLICT) {
    return null;
  }

  const state = await getActiveWorkoutSession();
  if (state.status === "active") {
    return (
      <ActiveSessionConflictBanner
        sessionId={state.sessionId}
        continueHref={`/workouts/live/${state.planId}`}
      />
    );
  }
  if (state.status === "error") {
    return (
      <output className="mb-4 block text-sm text-[var(--color-danger)]">{state.message}</output>
    );
  }
  return null;
}
