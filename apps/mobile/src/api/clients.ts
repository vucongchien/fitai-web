import { createClient } from "@connectrpc/connect";
import { CoachingService } from "@fitai/contracts/contracts/core/coaching/v1/service/coaching_service_pb";
import { NutritionService } from "@fitai/contracts/contracts/core/nutrition/v1/service/nutrition_service_pb";
import { SoloMatchService } from "@fitai/contracts/contracts/core/solo_match/v1/service/solo_match_service_pb";
import { WorkoutExecutionService } from "@fitai/contracts/contracts/core/workout_execution/v1/service/workout_execution_service_pb";
import { AuthService } from "@fitai/contracts/contracts/generic/auth/v1/service/auth_service_pb";
import { NotificationService } from "@fitai/contracts/contracts/generic/notification/v1/service/notification_service_pb";
import { ExerciseService } from "@fitai/contracts/contracts/supporting/exercise/v1/service/exercise_service_pb";
import { GamificationService } from "@fitai/contracts/contracts/supporting/gamification/v1/service/gamification_service_pb";
import { ProfileService } from "@fitai/contracts/contracts/supporting/profile/v1/service/profile_service_pb";
import { SocialService } from "@fitai/contracts/contracts/supporting/social/v1/service/social_service_pb";

import { createNativeGrpcTransport } from "./grpc-transport";
import { nativeGrpc } from "./native-grpc";

export function requireServerUrl(value: string | undefined, label: string): string {
  if (!value) throw new Error(`${label} is missing. Configure it and rebuild the app.`);
  const url = new URL(value);
  if (url.protocol !== "https:") throw new Error(`${label} must use HTTPS.`);
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new Error(
      `${label} must be an HTTPS origin without credentials, path, query, or fragment.`,
    );
  }
  return url.href.replace(/\/$/, "");
}

export function createPublicAuthClient(baseUrl: string) {
  return createClient(
    AuthService,
    createNativeGrpcTransport({
      baseUrl: requireServerUrl(baseUrl, "RPC URL"),
      bridge: nativeGrpc,
    }),
  );
}

export function createMobileClients(
  baseUrl: string,
  getAccessToken: () => string | undefined | Promise<string | undefined>,
  getSessionSignal?: () => AbortSignal,
) {
  const transport = createNativeGrpcTransport({
    baseUrl: requireServerUrl(baseUrl, "RPC URL"),
    bridge: nativeGrpc,
    getAccessToken,
    getSessionSignal,
    defaultTimeoutMs: 15_000,
  });
  return {
    auth: createClient(AuthService, transport),
    coaching: createClient(CoachingService, transport),
    exercises: createClient(ExerciseService, transport),
    gamification: createClient(GamificationService, transport),
    nutrition: createClient(NutritionService, transport),
    notifications: createClient(NotificationService, transport),
    profile: createClient(ProfileService, transport),
    social: createClient(SocialService, transport),
    arena: createClient(SoloMatchService, transport),
    workouts: createClient(WorkoutExecutionService, transport),
  };
}

export type MobileClients = ReturnType<typeof createMobileClients>;
