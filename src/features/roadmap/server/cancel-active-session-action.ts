"use server";

import { abortWorkoutSession } from "@/features/workout/server/workout-actions";
import { getAccessToken } from "@/shared/auth/session";

export type CancelActiveSessionResult = { ok: true } | { ok: false; message: string };

export async function cancelActiveSessionAction(
  sessionId: string,
): Promise<CancelActiveSessionResult> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    return { ok: false, message: "Phiên đăng nhập đã hết hạn." };
  }

  try {
    await abortWorkoutSession(sessionId, "user_cancelled");
    return { ok: true };
  } catch (error) {
    console.warn("[cancelActiveSessionAction] abort failed:", error);
    return { ok: false, message: "Không thể hủy buổi tập. Vui lòng thử lại." };
  }
}
