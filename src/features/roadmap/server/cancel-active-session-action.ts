"use server";

import { getActiveWorkoutSession } from "@/features/workout/server/get-active-workout-session";
import { abortWorkoutSession } from "@/features/workout/server/workout-actions";
import { getAccessToken } from "@/shared/auth/session";

export type CancelActiveSessionResult = { ok: true } | { ok: false; message: string };

export async function cancelActiveSessionAction(
  sessionId: string,
): Promise<CancelActiveSessionResult> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    return { ok: false, message: "Your session has expired. Please sign in again." };
  }

  try {
    await abortWorkoutSession(sessionId, "user_cancelled");
    return { ok: true };
  } catch (error) {
    console.warn("[cancelActiveSessionAction] abort failed:", error);
    // The session may have ended on its own (another tab, a cancelled match, the timeout).
    const current = await getActiveWorkoutSession();
    if (
      current.status === "none" ||
      (current.status === "active" && current.sessionId !== sessionId)
    ) {
      return { ok: true };
    }
    return { ok: false, message: "We couldn't cancel that workout. Please try again." };
  }
}
