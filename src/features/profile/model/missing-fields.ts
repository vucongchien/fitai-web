/** Labels for the profile field codes GetProfile reports as missing. */
const LABELS: Record<string, string> = {
  goal: "your goal",
  experience_level: "your experience level",
  workout_times: "your weekly schedule",
  equipment: "your equipment",
  weight: "your weight",
  height: "your height",
  date_of_birth: "your birth date",
  gender: "your gender",
};

export function missingFieldLabel(code: string): string {
  return LABELS[code] ?? code.replaceAll("_", " ");
}

/** "your weight and your equipment", "a, b and c". */
export function formatMissingFields(codes: readonly string[]): string {
  const labels = codes.map(missingFieldLabel);
  if (labels.length <= 1) {
    return labels[0] ?? "";
  }
  return `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;
}

/** Names up to two missing fields; a longer list collapses to one short ask. */
export function missingFieldsSentence(codes: readonly string[]): string {
  if (codes.length > 2) {
    return "Answer a few quick questions so your coach can build your training plan and daily menu.";
  }
  return `Add ${formatMissingFields(codes)} to get your training plan and daily menu.`;
}

/** The onboarding link that walks only the steps still missing, then returns. */
export function completeProfileHref(from: string): string {
  return `/onboarding?resume=1&from=${encodeURIComponent(from)}`;
}
