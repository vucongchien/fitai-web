import { create } from "@bufbuild/protobuf";
import {
  SaveHealthProfileRequestSchema,
  type GetProfileResponse,
  type SaveHealthProfileRequest,
} from "@fitai/contracts/contracts/supporting/profile/v1/message/profile_messages_pb";

export const onboardingSteps = [
  "goals",
  "training",
  "body",
  "week",
  "setup",
  "safety",
  "coach",
] as const;
export type OnboardingStep = (typeof onboardingSteps)[number];
export const measurementNames = [
  "weightKg",
  "heightCm",
  "targetWeightKg",
  "bodyFatPercent",
  "targetBodyFatPercent",
] as const;
type Measurement = (typeof measurementNames)[number];
export type Measurements = Record<Measurement, string>;

export function initialAnswers(profile: GetProfileResponse | null) {
  return create(
    SaveHealthProfileRequestSchema,
    profile
      ? {
          goals: profile.goals,
          experienceLevel: profile.experienceLevel,
          dateOfBirth: profile.dateOfBirth,
          gender: profile.gender,
          availableEquipment: profile.availableEquipment,
          preferredMuscleGroups: profile.preferredMuscleGroups,
          preferredWorkoutTimes: profile.preferredWorkoutTimes,
          coachStyle: profile.coachStyle,
          timezone: profile.timezone,
        }
      : {},
  );
}

export function initialMeasurements(profile: GetProfileResponse | null): Measurements {
  return Object.fromEntries(
    measurementNames.map((name) => [
      name,
      profile && profile[name] > 0 ? String(profile[name]) : "",
    ]),
  ) as Measurements;
}

export function toggle<T>(items: readonly T[], value: T): T[] {
  return items.includes(value) ? items.filter((item) => item !== value) : [...items, value];
}

export function validateSlots(slots: readonly string[]) {
  if (slots.length > 10) throw new Error("Choose at most 10 weekly time slots.");
  const normalized = slots.map((slot) => {
    const match =
      /^(mon|tue|wed|thu|fri|sat|sun):([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/.exec(
        slot,
      );
    if (!match) throw new Error("Use a weekday and a time range such as Mon 17:30–19:00.");
    const start = Number(match[2]) * 60 + Number(match[3]);
    const end = Number(match[4]) * 60 + Number(match[5]);
    if (end <= start) throw new Error("A workout must end after it starts on the same day.");
    return { day: match[1], start, end };
  });
  for (let index = 0; index < normalized.length; index++) {
    const current = normalized[index];
    if (
      normalized
        .slice(index + 1)
        .some(
          (other) =>
            current.day === other.day && current.start < other.end && other.start < current.end,
        )
    )
      throw new Error("Time slots on the same day must not overlap.");
  }
}

function measurement(text: string, minimum: number, maximum: number, label: string) {
  if (!text.trim()) return 0;
  if (!/^\d+(?:[.,]\d+)?$/.test(text.trim())) throw new Error(`Enter a valid ${label}.`);
  const value = Number(text.trim().replace(",", "."));
  if (!Number.isFinite(value) || value < minimum || value > maximum)
    throw new Error(`${label} must be between ${minimum} and ${maximum}.`);
  return value;
}

export function validateBirthDate(value: string, today = new Date()) {
  if (!value) return;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error("Enter your birth date as YYYY-MM-DD.");
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    throw new Error("Enter a real calendar date.");
  const age =
    today.getFullYear() -
    year -
    (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)
      ? 1
      : 0);
  if (age < 14 || age > 90) throw new Error("Age must be between 14 and 90 years old.");
}

export function stepRequest(
  step: OnboardingStep,
  answers: SaveHealthProfileRequest,
  numbers: Measurements,
  timeZone: string,
  finish = false,
) {
  const request = create(SaveHealthProfileRequestSchema, {
    timezone: timeZone,
    finishOnboarding: finish,
  });
  switch (step) {
    case "goals":
      request.goals = [...answers.goals];
      break;
    case "training":
      request.weightKg = measurement(numbers.weightKg, 35, 300, "Weight (kg)");
      request.experienceLevel = answers.experienceLevel;
      break;
    case "body":
      request.heightCm = measurement(numbers.heightCm, 120, 230, "Height (cm)");
      request.targetWeightKg = measurement(numbers.targetWeightKg, 35, 300, "Target weight (kg)");
      request.bodyFatPercent = measurement(numbers.bodyFatPercent, 5, 60, "Body fat (%)");
      request.targetBodyFatPercent = measurement(
        numbers.targetBodyFatPercent,
        5,
        60,
        "Target body fat (%)",
      );
      validateBirthDate(answers.dateOfBirth);
      request.dateOfBirth = answers.dateOfBirth;
      request.gender = answers.gender;
      break;
    case "week":
      validateSlots(answers.preferredWorkoutTimes);
      request.preferredWorkoutTimes = [...answers.preferredWorkoutTimes];
      break;
    case "setup":
      request.availableEquipment = [...answers.availableEquipment];
      request.preferredMuscleGroups = [...answers.preferredMuscleGroups];
      break;
    case "safety":
      request.injuries = answers.injuries;
      if (request.injuries.some((injury) => !injury.region))
        throw new Error("Choose the painful area.");
      break;
    case "coach":
      request.coachStyle = answers.coachStyle;
      break;
  }
  return request;
}

export function profileConfirms(profile: GetProfileResponse, request: SaveHealthProfileRequest) {
  if (request.finishOnboarding && !profile.onboardingFinishedAt) return false;
  for (const field of [
    ...measurementNames,
    "dateOfBirth",
    "gender",
    "experienceLevel",
    "coachStyle",
    "timezone",
  ] as const) {
    const value = request[field];
    if (
      value &&
      (typeof value === "number"
        ? Math.abs(Number(profile[field]) - value) > 0.01
        : profile[field] !== value)
    )
      return false;
  }
  for (const field of [
    "goals",
    "preferredWorkoutTimes",
    "availableEquipment",
    "preferredMuscleGroups",
  ] as const) {
    if (
      request[field].length &&
      JSON.stringify([...request[field]].sort()) !== JSON.stringify([...profile[field]].sort())
    )
      return false;
  }
  for (const injury of request.injuries) {
    if (
      !profile.injuries.some(
        (saved) =>
          !saved.isRecovered &&
          saved.region === injury.region &&
          saved.muscle === injury.muscle &&
          saved.side === injury.side &&
          saved.severity === injury.severity &&
          saved.notes === injury.notes,
      )
    )
      return false;
  }
  return true;
}
