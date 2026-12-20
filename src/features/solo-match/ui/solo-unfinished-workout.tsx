import type { ReactNode } from "react";

import { ActiveSessionConflictBanner } from "@/features/roadmap/ui/active-session-conflict-banner";
import { startedBeforeMatch } from "@/features/solo-match/domain/match-state";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import { liveSessionHref } from "@/features/workout/model/active-session-conflict";
import type { ActiveWorkoutSessionState } from "@/features/workout/server/get-active-workout-session";

interface SoloUnfinishedWorkoutProps {
  activeMatch?: SoloMatchSummary | null;
  children?: ReactNode;
  openSession: ActiveWorkoutSessionState;
}

export function SoloUnfinishedWorkout({
  activeMatch,
  children,
  openSession,
}: SoloUnfinishedWorkoutProps) {
  if (
    openSession.status !== "active" ||
    (activeMatch && !startedBeforeMatch(openSession.startedAtMs, activeMatch))
  ) {
    return children;
  }
  return (
    <ActiveSessionConflictBanner
      key={openSession.sessionId}
      continueHref={liveSessionHref(openSession.planId)}
      sessionId={openSession.sessionId}
    />
  );
}
