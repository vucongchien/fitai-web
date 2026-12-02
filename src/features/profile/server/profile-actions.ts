"use server";

import { Code, ConnectError, createClient } from "@connectrpc/connect";
import { revalidatePath } from "next/cache";

import { formatWorkoutTimesToProto } from "@/features/onboarding/domain/workout-times-normalizer";
import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";
import { getRequestLocale } from "@/shared/i18n/server";

import type { InjuryDraft } from "../model/injury";
import { toInjuryInput } from "../model/injury";
import { mapCoachStyleToEnum, mapGoalToEnum } from "../model/profile.mapper";
import type { ProfileViewModel } from "../model/profile.types";
import { getProfileData } from "./get-profile-data";

function safeRevalidatePath(path: string): void {
  try {
    revalidatePath(path);
  } catch {
    // Silently continue if called outside active request context (e.g. unit tests)
  }
}

export async function updateProfileServerAction(
  updated: Partial<ProfileViewModel>,
  /** IANA zone from the browser; empty keeps the stored zone. */
  timeZone = "",
): Promise<{ success: boolean; message: string }> {
  try {
    const [accessToken, locale] = await Promise.all([getAccessToken(), getRequestLocale()]);
    const transport = createServerTransport(accessToken, locale);
    const client = createClient(ProfileService, transport);

    // 1. Fetch current profile state để merge an toàn
    let current: ProfileViewModel | null = null;
    try {
      current = await getProfileData();
    } catch {
      // Offline fallback
    }

    const weightKg =
      updated.highlights?.currentWeightKg ?? current?.highlights.currentWeightKg ?? 0;
    const heightCm = updated.healthMetrics?.heightCm ?? current?.healthMetrics.heightCm ?? 0;
    const targetWeightKg =
      updated.highlights?.targetWeightKg ?? current?.highlights.targetWeightKg ?? 0;
    const bodyFatPercent =
      updated.highlights?.bodyFatPercent ?? current?.highlights.bodyFatPercent ?? 0;
    const targetBodyFatPercent =
      updated.healthMetrics?.targetBodyFatPercent ??
      current?.healthMetrics.targetBodyFatPercent ??
      0;
    const dateOfBirth = updated.user?.dateOfBirth ?? current?.user.dateOfBirth ?? "";
    const gender = (updated.user?.gender ?? current?.user.gender ?? "").toUpperCase();
    const experienceLevel = (
      updated.user?.experienceLevel ??
      current?.user.experienceLevel ??
      ""
    ).toUpperCase();

    const rawGoals = updated.healthMetrics?.goals ?? current?.healthMetrics.goals ?? [];
    const goalsEnum = rawGoals.map(mapGoalToEnum).filter(Boolean);

    const rawEquipment =
      updated.settings?.availableEquipment ?? current?.settings.availableEquipment ?? [];

    const rawMuscles =
      updated.healthMetrics?.preferredMuscleGroups ??
      current?.healthMetrics.preferredMuscleGroups ??
      [];

    const coachStyleStr = updated.settings?.coachStyle ?? current?.settings.coachStyle ?? "";
    const coachStyleEnum = mapCoachStyleToEnum(coachStyleStr);

    const rawPreferredTimes =
      updated.settings?.preferredWorkoutTimes ?? current?.settings.preferredWorkoutTimes ?? [];
    const preferredWorkoutTimes = formatWorkoutTimesToProto(rawPreferredTimes as any);

    const res = await client.updateProfile({
      weightKg,
      heightCm,
      dateOfBirth,
      gender,
      goals: goalsEnum,
      experienceLevel,
      preferredWorkoutTimes,
      availableEquipment: rawEquipment,
      preferredMuscleGroups: rawMuscles,
      coachStyle: coachStyleEnum,
      targetWeightKg,
      targetBodyFatPercent,
      bodyFatPercent,
      timezone: timeZone,
      preferredLocale: locale,
    });

    if (res.success) {
      safeRevalidatePath("/profile");
      safeRevalidatePath("/home");
    }

    return { success: res.success, message: res.message || "Profile updated successfully" };
  } catch (error: any) {
    console.error("[gRPC ProfileService.UpdateProfile] Error:", error?.message || error);
    return { success: false, message: error?.message || "Failed to update profile on server" };
  }
}

export async function logBodyMetricsServerAction(metrics: {
  weightKg: number;
  bodyFatPercent: number;
  heightCm?: number;
  progressPhotoUrl?: string;
}): Promise<{ success: boolean; logId?: string; message?: string }> {
  try {
    const [accessToken, locale] = await Promise.all([getAccessToken(), getRequestLocale()]);
    const transport = createServerTransport(accessToken, locale);
    const client = createClient(ProfileService, transport);

    const res = await client.logPeriodicMetrics({
      weightKg: metrics.weightKg,
      bodyFatPercent: metrics.bodyFatPercent,
      heightCm: metrics.heightCm ?? 0,
      progressPhotoUrl: metrics.progressPhotoUrl ?? "",
    });

    safeRevalidatePath("/profile");
    safeRevalidatePath("/home");
    safeRevalidatePath("/progress");

    return {
      success: true,
      logId: res.logId,
      message: res.message || "Metrics recorded successfully",
    };
  } catch (error: any) {
    console.error("[gRPC ProfileService.LogPeriodicMetrics] Error:", error?.message || error);
    return { success: false, message: error?.message || "Failed to record metrics" };
  }
}

export async function reportInjuryServerAction(
  injury: InjuryDraft,
): Promise<{ success: boolean; injuryId?: string; message?: string; alreadyExists?: boolean }> {
  const input = toInjuryInput(injury);
  if (!input) {
    return { success: false, message: "Choose the painful area first." };
  }
  try {
    const [accessToken, locale] = await Promise.all([getAccessToken(), getRequestLocale()]);
    const transport = createServerTransport(accessToken, locale);
    const client = createClient(ProfileService, transport);

    const res = await client.reportInjury(input);

    if (res.success) {
      safeRevalidatePath("/profile");
      safeRevalidatePath("/home");
    }

    return { success: res.success, injuryId: res.injuryId, message: res.message };
  } catch (error: any) {
    console.error("[gRPC ProfileService.ReportInjury] Error:", error?.message || error);
    if (ConnectError.from(error).code === Code.AlreadyExists) {
      return {
        success: false,
        alreadyExists: true,
        message: "This injury is already reported as active.",
      };
    }
    return { success: false, message: error?.message || "Failed to report injury" };
  }
}

const ALLOWED_PROFILE_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function createProfileImageUploadServerAction(input: {
  fileName: string;
  contentType: string;
}): Promise<{ success: boolean; uploadUrl?: string; publicUrl?: string; message?: string }> {
  const fileName = input.fileName.trim();
  const contentType = input.contentType.trim().toLowerCase();

  if (!fileName) {
    return { success: false, message: "File name is required." };
  }
  if (!ALLOWED_PROFILE_IMAGE_TYPES.has(contentType)) {
    return {
      success: false,
      message: "Unsupported image format. Please choose a JPEG, PNG, or WebP image.",
    };
  }

  try {
    const [accessToken, locale] = await Promise.all([getAccessToken(), getRequestLocale()]);
    const transport = createServerTransport(accessToken, locale);
    const client = createClient(ProfileService, transport);

    const res = await client.createProfileImageUpload({ fileName, contentType });
    if (!res.uploadUrl || !res.publicUrl) {
      return { success: false, message: "Upload URL was not returned by server." };
    }

    return {
      success: true,
      uploadUrl: res.uploadUrl,
      publicUrl: res.publicUrl,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to prepare image upload.";
    console.error("[gRPC ProfileService.CreateProfileImageUpload] Error:", message);
    return { success: false, message };
  }
}

export async function updateIdentityServerAction(input: {
  fullName?: string;
  avatarUrl?: string;
}): Promise<{
  success: boolean;
  fullName?: string;
  avatarUrl?: string;
  message: string;
}> {
  const fullName = input.fullName !== undefined ? input.fullName.trim() : undefined;
  const avatarUrl = input.avatarUrl !== undefined ? input.avatarUrl.trim() : undefined;

  if (fullName !== undefined && fullName.length === 0) {
    return { success: false, message: "Display name cannot be empty." };
  }
  if (fullName === undefined && avatarUrl === undefined) {
    return { success: false, message: "No identity changes provided." };
  }

  try {
    const [accessToken, locale] = await Promise.all([getAccessToken(), getRequestLocale()]);
    const transport = createServerTransport(accessToken, locale);
    const client = createClient(ProfileService, transport);

    const res = await client.updateIdentity({
      ...(fullName !== undefined ? { fullName } : {}),
      ...(avatarUrl !== undefined ? { avatarUrl } : {}),
    });

    safeRevalidatePath("/profile");
    safeRevalidatePath("/settings");
    safeRevalidatePath("/home");
    safeRevalidatePath("/community");
    safeRevalidatePath("/leaderboard");

    return {
      success: true,
      fullName: res.fullName,
      avatarUrl: res.avatarUrl,
      message: res.message || "Profile identity updated successfully",
    };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to update profile identity on server";
    console.error("[gRPC ProfileService.UpdateIdentity] Error:", message);
    return { success: false, message };
  }
}

export async function recoverInjuryServerAction(
  injuryId: string,
): Promise<{ success: boolean; message?: string }> {
  try {
    const [accessToken, locale] = await Promise.all([getAccessToken(), getRequestLocale()]);
    const transport = createServerTransport(accessToken, locale);
    const client = createClient(ProfileService, transport);

    const res = await client.recoverInjury({ injuryId });

    if (res.success) {
      safeRevalidatePath("/profile");
      safeRevalidatePath("/home");
    }

    return { success: res.success, message: res.message };
  } catch (error: any) {
    console.error("[gRPC ProfileService.RecoverInjury] Error:", error?.message || error);
    return { success: false, message: error?.message || "Failed to update injury recovery status" };
  }
}
