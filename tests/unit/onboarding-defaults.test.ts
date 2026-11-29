import { describe, expect, it } from "vitest";

import {
  onboardingDefaults,
  onboardingSchema,
} from "@/features/onboarding/domain/onboarding-schema";

describe("onboarding defaults", () => {
  it("leaves the user's personal facts empty", () => {
    expect(onboardingDefaults.dateOfBirth).toBe("");
    expect(onboardingDefaults.gender).toBeUndefined();
    expect(onboardingDefaults.bodyFatPercent).toBeUndefined();
    expect(onboardingDefaults.targetBodyFatPercent).toBeUndefined();
  });

  it("asks for gender and date of birth before the form can be sent", () => {
    const result = onboardingSchema.safeParse({ ...onboardingDefaults, equipment: [1] });
    expect(result.success).toBe(false);
    const messages = result.error?.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`,
    );
    expect(messages).toEqual(
      expect.arrayContaining([
        "gender: Choose your gender.",
        "dateOfBirth: Enter your date of birth.",
      ]),
    );
  });

  it("accepts the form without body fat", () => {
    const result = onboardingSchema.safeParse({
      ...onboardingDefaults,
      equipment: [1],
      gender: "male",
      dateOfBirth: "1995-10-20",
    });
    expect(result.success).toBe(true);
  });
});
