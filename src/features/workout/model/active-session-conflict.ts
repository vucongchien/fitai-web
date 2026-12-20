export const ACTIVE_SESSION_CONFLICT = "active_session";

const LIVE_SESSION_PATH = /^\/workouts\/live\/[\w-]+$/u;

export function activeSessionConflictHref(requestedPlanId: string): string {
  const next = `/workouts/live/${requestedPlanId}`;
  return `/roadmap?conflict=${ACTIVE_SESSION_CONFLICT}&next=${encodeURIComponent(next)}`;
}

// Solo fallback plans ("solo-<match>") exist only inside their match, so they have no live page.
export function liveSessionHref(planId: string): string | undefined {
  return planId.startsWith("solo-") ? undefined : `/workouts/live/${planId}`;
}

// Only a live-session path is accepted, so `next` can never send the user off-site.
export function parseAfterCancelHref(next: string | undefined): string {
  if (next && LIVE_SESSION_PATH.test(next)) {
    return next;
  }
  return "/roadmap";
}
