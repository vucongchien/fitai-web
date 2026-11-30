import { Code, ConnectError } from "@connectrpc/connect";

export type EntryRoute = "/home" | "/login" | "/onboarding";

/** Where the athlete stands with onboarding. */
export type OnboardingState = "finished" | "unfinished" | "missing" | "unreadable";

interface EntryState {
  hasValidSession: boolean;
  profile: OnboardingState;
}

export function resolveEntryRoute({ hasValidSession, profile }: EntryState): EntryRoute {
  if (!hasValidSession) {
    return "/login";
  }
  if (profile === "unfinished" || profile === "missing") {
    return "/onboarding";
  }
  // A read failure must not trap an athlete who already finished onboarding.
  return "/home";
}

/** Reads the onboarding state from GetProfile's outcome. */
export function onboardingStateOf(
  profile: { onboardingFinishedAt: string } | null,
  error?: unknown,
): OnboardingState {
  if (error !== undefined) {
    return ConnectError.from(error).code === Code.NotFound ? "missing" : "unreadable";
  }
  if (!profile) {
    return "missing";
  }
  return profile.onboardingFinishedAt ? "finished" : "unfinished";
}
