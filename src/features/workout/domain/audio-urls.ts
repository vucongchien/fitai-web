// S3 / Supabase URL builders for prerecorded workout audio assets.

const WORKOUT_AUDIO_S3_BASE =
  process.env.NEXT_PUBLIC_WORKOUT_AUDIO_BASE_URL?.replace(/\/$/, "") ||
  "https://lqhhwimtzrcrmyfhlizv.supabase.co/storage/v1/object/public/gym-companion-assets/workout_audio";

export type LifecycleCueCode =
  | "set_start"
  | "set_end"
  | "rest_start"
  | "workout_complete"
  | "ready_3"
  | "ready_2"
  | "ready_1"
  | "go";

const SYSTEM_CUE_AUDIO_ALIASES: Record<string, string> = {
  err_knee_valgus: "knee_valgus",
  err_knee_over_toe: "knee_over_toe",
};

export const SYSTEM_CUE_AUDIO_KEYS_LIST = [
  "err_no_person_detected",
  "err_low_keypoint_visibility",
  "err_missing_landmarks",
  "err_rule_not_configured",
  "err_insufficient_rep_travel",
  "err_incorrect_depth",
  "err_prereq_violation",
  "signed_hip_y_diff",
  "knee_angle",
  "elbow_angle",
  "hip_angle",
  "torso_angle",
  "spine_alignment",
  "knee_valgus",
  "knee_over_toe",
  "incomplete_rom",
  "fast_eccentric",
  "asymmetry",
  "alignment",
  "head_position",
  "foot_placement",
] as const;

const SYSTEM_CUE_AUDIO_KEYS = new Set<string>(SYSTEM_CUE_AUDIO_KEYS_LIST);

export function getCountAudioUrl(count: number, locale: "vi" | "en" = "vi"): string | null {
  if (!Number.isInteger(count) || count < 1 || count > 60) {
    return null;
  }
  return `${WORKOUT_AUDIO_S3_BASE}/counts/${locale}/${count}.mp3`;
}

export function getSystemCueAudioUrl(
  rawKey?: string | null,
  locale: "vi" | "en" = "vi",
): string | null {
  if (!rawKey || typeof rawKey !== "string") {
    return null;
  }
  const normalized = rawKey
    .trim()
    .toLowerCase()
    .replace(/^rule[-_]/i, "")
    .replace(/[\s-]+/g, "_");
  const canonical = SYSTEM_CUE_AUDIO_ALIASES[normalized] ?? normalized;
  if (!SYSTEM_CUE_AUDIO_KEYS.has(canonical)) {
    return null;
  }
  return `${WORKOUT_AUDIO_S3_BASE}/system/${locale}/${canonical}.mp3`;
}

export function getLifecycleAudioUrl(code: LifecycleCueCode, locale: "vi" | "en" = "vi"): string {
  return `${WORKOUT_AUDIO_S3_BASE}/lifecycle/${locale}/${code}.mp3`;
}
