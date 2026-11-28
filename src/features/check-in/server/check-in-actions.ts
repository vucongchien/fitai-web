"use server";

import { Code, ConnectError, createClient } from "@connectrpc/connect";

import { CheckInChoice } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import { CoachingService } from "@/shared/api/gen/contracts/core/coaching/v1/service/coaching_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

const CHOICES = {
  EASE: CheckInChoice.EASE_NEXT_7_DAYS,
  KEEP: CheckInChoice.KEEP,
  MOVE: CheckInChoice.MOVE_SLOT,
  REMOVE: CheckInChoice.REMOVE_SLOT,
} as const;

export async function respondToCheckInAction(
  id: string,
  choice: keyof typeof CHOICES,
  moveTo?: number,
): Promise<{ success: boolean; easedSessions?: number; message?: string }> {
  try {
    const accessToken = await getAccessToken();
    const client = createClient(CoachingService, createServerTransport(accessToken));
    const res = await client.respondToCheckIn({
      checkInId: id,
      choice: CHOICES[choice],
      moveTo,
    });
    return { success: true, easedSessions: res.easedSessions };
  } catch (error) {
    const connectError = ConnectError.from(error);
    if (connectError.code === Code.FailedPrecondition) {
      return { success: false, message: "This suggestion is no longer available." };
    }
    console.error("[gRPC CoachingService.RespondToCheckIn] Error:", connectError.message);
    return { success: false, message: "Could not save your answer. Please try again." };
  }
}
