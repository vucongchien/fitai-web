import { describe, expect, it } from "vitest";

import {
  formValuesFromProfile,
  mapCoachStyleToProto,
  mapExperienceToProto,
  mapGoalToProto,
  saveInputForFields,
} from "@/features/onboarding/domain/onboarding-mapper";
import { onboardingDefaults } from "@/features/onboarding/domain/onboarding-schema";
import {
  Equipment,
  JointRegion,
  MuscleGroup,
} from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";

describe("onboarding mapper: nothing is filled in for the user", () => {
  it("maps nothing to nothing", () => {
    expect(mapGoalToProto([])).toEqual([]);
    expect(mapExperienceToProto(undefined)).toBe("");
    expect(mapCoachStyleToProto(undefined)).toBe("");
  });

  it("maps known values", () => {
    expect(mapGoalToProto(["fat-loss", "strength"])).toEqual(["FAT_LOSS", "STRENGTH"]);
    expect(mapExperienceToProto("advanced")).toBe("ADVANCED");
    expect(mapCoachStyleToProto("strict")).toBe("STRICT");
  });

  it("sends only the fields of the step, and only those set", () => {
    const input = saveInputForFields(
      { ...onboardingDefaults, weightKg: 72, experienceLevel: "beginner", heightCm: 180 },
      ["weightKg", "experienceLevel"],
    );
    expect(input).toEqual({ weightKg: 72, experienceLevel: "BEGINNER" });
  });

  it("a skipped step sends nothing", () => {
    expect(saveInputForFields(onboardingDefaults, ["goals"])).toEqual({});
    expect(saveInputForFields(onboardingDefaults, ["heightCm", "dateOfBirth", "gender"])).toEqual(
      {},
    );
    expect(saveInputForFields(onboardingDefaults, ["preferredWorkoutTimes"])).toEqual({});
    expect(saveInputForFields(onboardingDefaults, ["muscleFocus"])).toEqual({});
    expect(saveInputForFields(onboardingDefaults, ["injuryStatus", "injuryRegion"])).toEqual({});
    expect(saveInputForFields(onboardingDefaults, ["coachStyle"])).toEqual({});
  });

  it("saves bodyweight only when the setup step picks no equipment", () => {
    expect(saveInputForFields(onboardingDefaults, ["equipment", "muscleFocus"])).toEqual({
      availableEquipment: [Equipment.BODY_ONLY],
    });
  });

  it("maps a filled body step with gender in upper case", () => {
    const input = saveInputForFields(
      {
        ...onboardingDefaults,
        heightCm: 165,
        dateOfBirth: "1994-02-03",
        gender: "female",
        targetWeightKg: 58,
      },
      ["heightCm", "dateOfBirth", "gender", "targetWeightKg", "bodyFatPercent"],
    );
    expect(input).toEqual({
      heightCm: 165,
      dateOfBirth: "1994-02-03",
      gender: "FEMALE",
      targetWeightKg: 58,
    });
  });

  it("maps the week, setup and injury steps", () => {
    const week = saveInputForFields(
      { ...onboardingDefaults, preferredWorkoutTimes: { mon: ["17:30-19:00"] } },
      ["preferredWorkoutTimes"],
    );
    expect(week.preferredWorkoutTimes).toEqual(["mon:17:30-19:00"]);

    const setup = saveInputForFields(
      { ...onboardingDefaults, equipment: [Equipment.DUMBBELL], muscleFocus: [MuscleGroup.CHEST] },
      ["equipment", "muscleFocus"],
    );
    expect(setup).toEqual({
      availableEquipment: [Equipment.DUMBBELL],
      preferredMuscleGroups: [MuscleGroup.CHEST],
    });

    const injury = saveInputForFields(
      { ...onboardingDefaults, injuryStatus: "active", injuryRegion: JointRegion.KNEE },
      ["injuryStatus", "injuryRegion"],
    );
    expect(injury.injuries).toHaveLength(1);
  });
});

describe("formValuesFromProfile", () => {
  it("seeds the form from the stored profile", () => {
    const values = formValuesFromProfile({
      goals: ["FAT_LOSS"],
      experienceLevel: "INTERMEDIATE",
      weightKg: 70,
      heightCm: 0,
      dateOfBirth: "",
      gender: "MALE",
      targetWeightKg: 0,
      bodyFatPercent: 0,
      targetBodyFatPercent: 0,
      preferredWorkoutTimes: ["mon:17:30-19:00", "thu:06:00-07:00"],
      availableEquipment: [Equipment.BARBELL],
      preferredMuscleGroups: [],
      coachStyle: "",
    });
    expect(values.goals).toEqual(["fat-loss"]);
    expect(values.experienceLevel).toBe("intermediate");
    expect(values.weightKg).toBe(70);
    expect(values.heightCm).toBeUndefined();
    expect(values.gender).toBe("male");
    expect(values.coachStyle).toBeUndefined();
    expect(values.preferredWorkoutTimes).toEqual({ mon: ["17:30-19:00"], thu: ["06:00-07:00"] });
    expect(values.equipment).toEqual([Equipment.BARBELL]);
  });
});
