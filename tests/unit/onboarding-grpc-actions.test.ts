import { create } from "@bufbuild/protobuf";
import type { Client, Transport } from "@connectrpc/connect";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { onboardingDefaults } from "@/features/onboarding/domain/onboarding-schema";
import { Equipment } from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";
import { SaveHealthProfileResponseSchema } from "@/shared/api/gen/contracts/supporting/profile/v1/message/profile_messages_pb";
import type { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";

type ProfileClient = Client<typeof ProfileService>;

const mockSaveHealthProfile = vi.fn<ProfileClient["saveHealthProfile"]>();

vi.mock<typeof import("@connectrpc/connect")>(import("@connectrpc/connect"), async (orig) => ({
  ...(await orig()),
  createClient: (_service: unknown, _transport: unknown) =>
    ({ saveHealthProfile: mockSaveHealthProfile }) as never,
}));

vi.mock<typeof import("@/shared/api/server/transport")>(
  import("@/shared/api/server/transport"),
  () => ({
    createServerTransport: vi.fn<() => Transport>(() => ({}) as Transport),
  }),
);

vi.mock<typeof import("@/shared/auth/session")>(import("@/shared/auth/session"), () => ({
  getAccessToken: () => Promise.resolve("valid_token_xyz"),
  getAuthenticatedUserId: () => Promise.resolve("usr-onboarding-123"),
}));

describe("saveOnboardingStepAction", () => {
  beforeEach(() => {
    vi.resetModules();
    mockSaveHealthProfile.mockReset();
    mockSaveHealthProfile.mockResolvedValue(
      create(SaveHealthProfileResponseSchema, {
        userId: "usr-onboarding-123",
        message: "Health profile saved successfully",
        missingFields: ["equipment", "height"],
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("sends only the step's fields with the browser zone, and returns what is still missing", async () => {
    const { saveOnboardingStepAction } =
      await import("@/features/onboarding/server/onboarding-actions");

    const result = await saveOnboardingStepAction(
      {
        ...onboardingDefaults,
        weightKg: 72,
        experienceLevel: "beginner",
        equipment: [Equipment.BARBELL],
      },
      ["weightKg", "experienceLevel"],
      { finish: false, timeZone: "Asia/Ho_Chi_Minh" },
    );

    expect(mockSaveHealthProfile).toHaveBeenCalledWith({
      weightKg: 72,
      experienceLevel: "BEGINNER",
      timezone: "Asia/Ho_Chi_Minh",
      preferredLocale: "vi",
      finishOnboarding: false,
    });
    expect(result).toEqual({
      ok: true,
      message: "Health profile saved successfully",
      missingFields: ["equipment", "height"],
    });
  });

  it("finishing with every step skipped sends no field and marks onboarding finished", async () => {
    const { saveOnboardingStepAction } =
      await import("@/features/onboarding/server/onboarding-actions");

    await saveOnboardingStepAction(onboardingDefaults, [], { finish: true, timeZone: "UTC" });

    expect(mockSaveHealthProfile).toHaveBeenCalledWith({
      timezone: "UTC",
      preferredLocale: "vi",
      finishOnboarding: true,
    });
  });

  it("reports a failed save", async () => {
    mockSaveHealthProfile.mockRejectedValueOnce(new Error("network down"));
    const { saveOnboardingStepAction } =
      await import("@/features/onboarding/server/onboarding-actions");

    const result = await saveOnboardingStepAction(onboardingDefaults, ["goals"], {
      finish: false,
      timeZone: "",
    });

    expect(result.ok).toBe(false);
    expect(result.missingFields).toEqual([]);
  });
});
