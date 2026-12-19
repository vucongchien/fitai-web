import {
  Equipment,
  type MuscleGroup,
} from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";
import type { InjuryInputInit } from "@/shared/profile/injury";
import { toInjuryInput } from "@/shared/profile/injury";

import type { OnboardingFormValues, OnboardingValues } from "./onboarding-schema";
import type { PreferredWorkoutTimesMap } from "./workout-times-normalizer";
import { formatWorkoutTimesToProto, normalizeWorkoutTimes } from "./workout-times-normalizer";

type Goal = OnboardingValues["goals"][number];

const GOAL_TO_PROTO: Record<Goal, string> = {
  "build-muscle": "BUILD_MUSCLE",
  "fat-loss": "FAT_LOSS",
  strength: "STRENGTH",
  endurance: "ENDURANCE",
};

/** Maps the chosen goals; none chosen maps to none (the backend then reports the goal missing). */
export function mapGoalToProto(goals: readonly string[]): string[] {
  const out: string[] = [];
  for (const goal of goals) {
    const code = GOAL_TO_PROTO[goal as Goal];
    if (code && !out.includes(code)) {
      out.push(code);
    }
  }
  return out;
}

/** Empty when the user has not chosen a level. */
export function mapExperienceToProto(level: string | undefined): string {
  return level ? level.toUpperCase() : "";
}

/** Empty when the user has not chosen a coach style. */
export function mapCoachStyleToProto(style: string | undefined): string {
  return style ? style.toUpperCase() : "";
}

export function mapOnboardingInjuries(
  values: Pick<
    OnboardingValues,
    | "injuryStatus"
    | "injuryRegion"
    | "injuryMuscle"
    | "injurySide"
    | "injurySeverity"
    | "injuryNotes"
  >,
): InjuryInputInit[] {
  if (values.injuryStatus === "none") {
    return [];
  }
  const input = toInjuryInput({
    region: values.injuryRegion,
    muscle: values.injuryMuscle,
    side: values.injurySide,
    severity: values.injurySeverity,
    notes: values.injuryNotes?.trim() || "Reported during onboarding",
  });
  return input ? [input] : [];
}

/** A SaveHealthProfile request body; a missing key keeps what is stored. */
export interface OnboardingSaveInput {
  goals?: string[];
  experienceLevel?: string;
  weightKg?: number;
  heightCm?: number;
  targetWeightKg?: number;
  bodyFatPercent?: number;
  targetBodyFatPercent?: number;
  dateOfBirth?: string;
  gender?: string;
  preferredWorkoutTimes?: string[];
  availableEquipment?: Equipment[];
  preferredMuscleGroups?: MuscleGroup[];
  injuries?: InjuryInputInit[];
  coachStyle?: string;
}

const positive = (value: number | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

/** One step's request: only its fields the user set (a skipped step sends nothing). */
export function saveInputForFields(
  values: OnboardingFormValues,
  fields: readonly string[],
): OnboardingSaveInput {
  const has = (field: string) => fields.includes(field);
  const input: OnboardingSaveInput = {};

  if (has("goals")) {
    const goals = mapGoalToProto(values.goals ?? []);
    if (goals.length > 0) input.goals = goals;
  }
  if (has("experienceLevel") && values.experienceLevel) {
    input.experienceLevel = mapExperienceToProto(values.experienceLevel);
  }
  for (const key of [
    "weightKg",
    "heightCm",
    "targetWeightKg",
    "bodyFatPercent",
    "targetBodyFatPercent",
  ] as const) {
    if (has(key) && positive(values[key])) input[key] = values[key];
  }
  if (has("dateOfBirth") && values.dateOfBirth) {
    input.dateOfBirth = values.dateOfBirth;
  }
  if (has("gender") && values.gender) {
    input.gender = values.gender.toUpperCase();
  }
  if (has("preferredWorkoutTimes")) {
    const times = formatWorkoutTimesToProto(
      normalizeWorkoutTimes(values.preferredWorkoutTimes) as PreferredWorkoutTimesMap,
    );
    if (times.length > 0) input.preferredWorkoutTimes = times;
  }
  if (has("equipment")) {
    // Nothing picked means no equipment: plan bodyweight exercises.
    input.availableEquipment =
      values.equipment.length > 0 ? [...values.equipment] : [Equipment.BODY_ONLY];
  }
  if (has("muscleFocus") && values.muscleFocus.length > 0) {
    input.preferredMuscleGroups = [...values.muscleFocus];
  }
  if (has("injuryStatus")) {
    const injuries = mapOnboardingInjuries(values);
    if (injuries.length > 0) input.injuries = injuries;
  }
  if (has("coachStyle") && values.coachStyle) {
    input.coachStyle = mapCoachStyleToProto(values.coachStyle);
  }
  return input;
}

/** What the form needs from a stored profile (GetProfile). */
export interface StoredProfile {
  goals: string[];
  experienceLevel: string;
  weightKg: number;
  heightCm: number;
  dateOfBirth: string;
  gender: string;
  targetWeightKg: number;
  bodyFatPercent: number;
  targetBodyFatPercent: number;
  preferredWorkoutTimes: string[];
  availableEquipment: Equipment[];
  preferredMuscleGroups: MuscleGroup[];
  coachStyle: string;
}

const PROTO_TO_GOAL = Object.fromEntries(
  Object.entries(GOAL_TO_PROTO).map(([goal, code]) => [code, goal as Goal]),
) as Record<string, Goal>;

const oneOf = <T extends string>(value: string, allowed: readonly T[]): T | undefined =>
  allowed.find((v) => v === value.toLowerCase());

/** Seeds the onboarding form with what the profile already holds. */
export function formValuesFromProfile(
  profile: StoredProfile,
  base: OnboardingFormValues,
): OnboardingFormValues;
export function formValuesFromProfile(profile: StoredProfile): Partial<OnboardingFormValues>;
export function formValuesFromProfile(
  profile: StoredProfile,
  base?: OnboardingFormValues,
): Partial<OnboardingFormValues> {
  const measure = (value: number) => (value > 0 ? value : undefined);
  const seeded: Partial<OnboardingFormValues> = {
    goals: profile.goals.map((g) => PROTO_TO_GOAL[g]).filter((g): g is Goal => Boolean(g)),
    experienceLevel: oneOf(profile.experienceLevel, [
      "beginner",
      "intermediate",
      "advanced",
    ] as const),
    weightKg: measure(profile.weightKg),
    heightCm: measure(profile.heightCm),
    targetWeightKg: measure(profile.targetWeightKg),
    bodyFatPercent: measure(profile.bodyFatPercent),
    targetBodyFatPercent: measure(profile.targetBodyFatPercent),
    dateOfBirth: profile.dateOfBirth || "",
    gender: oneOf(profile.gender, ["female", "male", "other"] as const),
    preferredWorkoutTimes: normalizeWorkoutTimes(profile.preferredWorkoutTimes) as Record<
      string,
      string[]
    >,
    equipment: [...profile.availableEquipment],
    muscleFocus: [...profile.preferredMuscleGroups],
    coachStyle: oneOf(profile.coachStyle, ["motivational", "strict", "scientific"] as const),
  };
  return base ? { ...base, ...seeded } : seeded;
}
