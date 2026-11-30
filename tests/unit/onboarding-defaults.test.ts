import { describe, expect, it } from "vitest";

import {
  onboardingDefaults,
  onboardingSchema,
} from "@/features/onboarding/domain/onboarding-schema";

const userEntered = {
  gender: "male",
  dateOfBirth: "1995-10-20",
  heightCm: 175,
  weightKg: 70,
  targetWeightKg: 68,
} as const;

describe("onboarding defaults", () => {
  it("leaves the user's personal facts empty", () => {
    expect(onboardingDefaults.dateOfBirth).toBe("");
    expect(onboardingDefaults.gender).toBeUndefined();
    expect(onboardingDefaults.heightCm).toBeUndefined();
    expect(onboardingDefaults.weightKg).toBeUndefined();
    expect(onboardingDefaults.targetWeightKg).toBeUndefined();
    expect(onboardingDefaults.bodyFatPercent).toBeUndefined();
    expect(onboardingDefaults.targetBodyFatPercent).toBeUndefined();
  });

  it("lets every measurement be skipped: nothing is required before saving", () => {
    expect(onboardingSchema.safeParse({ ...onboardingDefaults, equipment: [1] }).success).toBe(
      true,
    );
  });

  it("accepts the form without body fat", () => {
    const result = onboardingSchema.safeParse({
      ...onboardingDefaults,
      equipment: [1],
      ...userEntered,
    });
    expect(result.success).toBe(true);
  });
});
