import { z } from "zod";

import {
  BodySide,
  Equipment,
  InjurySeverity,
  JointRegion,
  MuscleGroup,
} from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";

import { countWorkoutSlots, MAX_WEEKLY_SLOTS } from "./workout-times-normalizer";

export function validateAgeBetween(dobString?: string, minAge = 14, maxAge = 90): boolean {
  if (!dobString) {
    return false;
  }
  const birthDate = new Date(dobString);
  if (isNaN(birthDate.getTime())) {
    return false;
  }
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= minAge && age <= maxAge;
}

// Zod enums straight from the generated proto enums; UNSPECIFIED (0) is never a valid pick.
const specified = <T extends z.core.util.EnumLike>(values: T) =>
  z.enum(values).refine((value) => value !== 0, "Choose a value.");

export const onboardingEquipmentEnum = specified(Equipment);
export const onboardingMuscleGroupEnum = specified(MuscleGroup);

export const onboardingGoalEnum = z.enum(["build-muscle", "fat-loss", "strength", "endurance"]);

// Every field may be skipped and completed later; a value the user enters must be valid.
const onboardingObjectSchema = z.object({
  goals: z.array(onboardingGoalEnum).min(1, "Choose at least one goal."),
  experienceLevel: z.enum(["beginner", "intermediate", "advanced"], {
    message: "Choose your experience level.",
  }),
  heightCm: z
    .number({ message: "Enter your height." })
    .min(120, "Enter a height from 120 to 230 cm.")
    .max(230, "Enter a height from 120 to 230 cm."),
  weightKg: z
    .number({ message: "Enter your current weight." })
    .min(35, "Enter a weight from 35 to 300 kg.")
    .max(300, "Enter a weight from 35 to 300 kg."),
  targetWeightKg: z
    .number()
    .min(35, "Enter a target weight from 35 to 300 kg.")
    .max(300)
    .optional(),
  bodyFatPercent: z
    .number()
    .min(5, "Body fat must be at least 5%.")
    .max(60, "Body fat must not exceed 60%.")
    .optional(),
  targetBodyFatPercent: z
    .number()
    .min(5, "Target body fat must be at least 5%.")
    .max(60, "Target body fat must not exceed 60%.")
    .optional(),
  gender: z.enum(["female", "male", "other"], { message: "Choose your gender." }),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date format (YYYY-MM-DD).")
    .refine((dob) => validateAgeBetween(dob, 14, 90), {
      message: "Age must be between 14 and 90 years old.",
    }),
  preferredWorkoutTimes: z
    .union([z.record(z.string(), z.array(z.string())), z.array(z.string())])
    .refine((val) => countWorkoutSlots(val) >= 1, {
      message: "Choose at least one workout slot.",
    })
    .refine((val) => countWorkoutSlots(val) <= MAX_WEEKLY_SLOTS, {
      message: `Choose at most ${MAX_WEEKLY_SLOTS} weekly slots.`,
    }),
  equipment: z.array(onboardingEquipmentEnum).min(1, "Choose at least one equipment option."),
  muscleFocus: z.array(onboardingMuscleGroupEnum),
  injuryStatus: z.enum(["none", "active"]),
  injuryRegion: z.enum(JointRegion),
  injuryMuscle: z.enum(MuscleGroup),
  injurySide: z.enum(BodySide),
  injurySeverity: z.enum(InjurySeverity),
  injuryNotes: z.string().optional(),
  coachStyle: z.enum(["motivational", "strict", "scientific"], {
    message: "Choose a coach style.",
  }),
});

export const onboardingSchema = onboardingObjectSchema.refine(
  (values) => values.injuryStatus === "none" || values.injuryRegion !== JointRegion.UNSPECIFIED,
  { message: "Choose the painful area.", path: ["injuryRegion"] },
);

/** Draft restore uses the unrefined object so partial drafts still parse. */
export const onboardingDraftSchema = onboardingObjectSchema.partial();

export type OnboardingValues = z.infer<typeof onboardingSchema>;

/** The form holds what the user entered so far; nothing is chosen for them. */
export type OnboardingFormValues = Omit<
  OnboardingValues,
  "experienceLevel" | "weightKg" | "heightCm" | "gender" | "coachStyle"
> & {
  experienceLevel?: OnboardingValues["experienceLevel"];
  weightKg?: OnboardingValues["weightKg"];
  heightCm?: OnboardingValues["heightCm"];
  gender?: OnboardingValues["gender"];
  coachStyle?: OnboardingValues["coachStyle"];
};

export const onboardingDefaults: OnboardingFormValues = {
  goals: [],
  dateOfBirth: "",
  preferredWorkoutTimes: {},
  equipment: [],
  muscleFocus: [],
  injuryStatus: "none",
  injuryRegion: JointRegion.UNSPECIFIED,
  injuryMuscle: MuscleGroup.UNSPECIFIED,
  injurySide: BodySide.BOTH,
  injurySeverity: InjurySeverity.MILD,
  injuryNotes: "",
};
