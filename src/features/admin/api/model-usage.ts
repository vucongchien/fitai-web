"use server";

import { Code, ConnectError, createClient } from "@connectrpc/connect";

import { CoachingService } from "@/shared/api/gen/contracts/core/coaching/v1/service/coaching_service_pb";
import { NutritionService } from "@/shared/api/gen/contracts/core/nutrition/v1/service/nutrition_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession, isAdminRole } from "@/shared/auth/session";

async function getUsageAccessToken(rangeDays: number) {
  const { accessToken, role } = await getAuthenticatedSession();
  if (!accessToken) {
    throw new ConnectError("Authentication required", Code.Unauthenticated);
  }
  if (!isAdminRole(role)) {
    throw new ConnectError("Administrator access required", Code.PermissionDenied);
  }
  if (rangeDays !== 7 && rangeDays !== 30) {
    throw new ConnectError("Invalid range", Code.InvalidArgument);
  }

  return accessToken;
}

export async function fetchCoachingModelUsage(rangeDays: number) {
  const accessToken = await getUsageAccessToken(rangeDays);
  const client = createClient(CoachingService, createServerTransport(accessToken));
  return client.adminGetCoachingModelUsage({ rangeDays });
}

export async function fetchNutritionModelUsage(rangeDays: number) {
  const accessToken = await getUsageAccessToken(rangeDays);
  const client = createClient(NutritionService, createServerTransport(accessToken));
  return client.adminGetNutritionModelUsage({ rangeDays });
}
