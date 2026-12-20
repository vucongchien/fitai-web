"use server";

import { Code, ConnectError, createClient } from "@connectrpc/connect";
import { revalidatePath } from "next/cache";

import { GamificationService } from "@/shared/api/gen/contracts/supporting/gamification/v1/service/gamification_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

import { safeBigIntToNumber } from "../model/gamification.mapper";

export type RepairStreakActionResult =
  | {
      ok: true;
      streakDays: number | null;
      isActiveToday: boolean;
      coins: number;
      lastActiveDate: string;
      transactionId: string;
    }
  | {
      ok: false;
      code: "UNAUTHENTICATED" | "INSUFFICIENT_FUNDS" | "NOT_REPAIRABLE" | "UNKNOWN";
    };

export async function repairStreakAction(
  idempotencyKey: string,
): Promise<RepairStreakActionResult> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    return { ok: false, code: "UNAUTHENTICATED" };
  }
  if (!process.env.FITAI_RPC_URL || !idempotencyKey.trim()) {
    return { ok: false, code: "UNKNOWN" };
  }

  try {
    const transport = createServerTransport(accessToken);
    const client = createClient(GamificationService, transport);
    const res = await client.repairStreak({ idempotencyKey: idempotencyKey.trim() });

    revalidatePath("/home");

    return {
      ok: true,
      streakDays: res.streakSummary?.currentStreak ?? null,
      isActiveToday: res.streakSummary?.isActiveToday ?? false,
      coins: safeBigIntToNumber(res.balanceAfter),
      lastActiveDate: res.streakSummary?.lastActiveDate ?? "",
      transactionId: res.transactionId,
    };
  } catch (error) {
    if (error instanceof ConnectError) {
      if (error.code === Code.Unauthenticated) {
        return { ok: false, code: "UNAUTHENTICATED" };
      }
      if (error.code === Code.FailedPrecondition) {
        const lower = error.rawMessage.toLowerCase();
        if (lower.includes("insufficient")) {
          return { ok: false, code: "INSUFFICIENT_FUNDS" };
        }
        return { ok: false, code: "NOT_REPAIRABLE" };
      }
    }
    console.warn("[repairStreakAction] failed to repair streak:", error);
    return { ok: false, code: "UNKNOWN" };
  }
}
