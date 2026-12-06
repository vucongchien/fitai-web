// Normalizes motion specification asset URLs and canonical exercise slugs

export const CANONICAL_EXERCISE_SLUGS = [
  "chair_dips",
  "glute_bridge",
  "jumping_jacks",
  "lateral_raise",
  "leg_raise",
  "lunge",
  "plank",
  "push_up",
  "side_plank",
  "sit_up",
  "squat",
  "tree_pose",
] as const;

export type CanonicalExerciseSlug = (typeof CANONICAL_EXERCISE_SLUGS)[number];

const CANONICAL_SLUG_SET = new Set<string>(CANONICAL_EXERCISE_SLUGS);

const EXERCISE_NAME_TO_SLUG: Record<string, CanonicalExerciseSlug> = {
  "3/4 sit-up": "sit_up",
  "barbell / bodyweight squat": "squat",
  "barbell full squat": "squat",
  "barbell lunge": "lunge",
  "bodyweight squat": "squat",
  "chair dip": "chair_dips",
  "chair dips": "chair_dips",
  "dumbbell lateral raise": "lateral_raise",
  "dumbbell lunge": "lunge",
  "forearm plank": "plank",
  "forward lunge": "lunge",
  "front plank": "plank",
  "front plank with twist": "plank",
  "glute bridge": "glute_bridge",
  "jumping jack": "jumping_jacks",
  "jumping jacks": "jumping_jacks",
  "lateral raise": "lateral_raise",
  "leg raise": "leg_raise",
  "leg raises": "leg_raise",
  lunge: "lunge",
  plank: "plank",
  "push up": "push_up",
  "push-up": "push_up",
  pushup: "push_up",
  "side plank": "side_plank",
  "sit up": "sit_up",
  "sit-up": "sit_up",
  situp: "sit_up",
  squat: "squat",
  "tree pose": "tree_pose",
  "tricep dip": "chair_dips",
  "tricep dips": "chair_dips",
  "triceps dip": "chair_dips",
  "triceps dips": "chair_dips",
  "weighted front plank": "plank",
  "weighted squat": "squat",
};

function extractSlugFromAssetPath(rawUrl?: string | null): string | null {
  if (!rawUrl) {
    return null;
  }
  const clean = rawUrl.trim().split("?")[0] ?? "";
  const fileName = (clean.split("/").pop() ?? "").toLowerCase();
  if (!fileName.endsWith(".json")) {
    return null;
  }
  let base = fileName.slice(0, -".json".length);
  if (base.endsWith("_rule")) {
    base = base.slice(0, -"_rule".length);
  } else if (base.endsWith("_dialogue")) {
    base = base.slice(0, -"_dialogue".length);
  }
  const candidate = base.replace(/-/g, "_");
  if (CANONICAL_SLUG_SET.has(candidate)) {
    return candidate;
  }
  return null;
}

export function resolveCanonicalExerciseSlug(
  exerciseId?: string | null,
  exerciseName?: string | null,
  assetUrl?: string | null,
): string {
  const fromUrl = extractSlugFromAssetPath(assetUrl);
  if (fromUrl) {
    return fromUrl;
  }

  for (const raw of [exerciseName, exerciseId]) {
    if (!raw) {
      continue;
    }
    const lower = raw.trim().toLowerCase();
    const withoutPrefix = lower.replace(/^ex[-_]/, "");
    const underscored = withoutPrefix.replace(/[\s-]+/g, "_");
    if (CANONICAL_SLUG_SET.has(underscored)) {
      return underscored;
    }
    const spaced = withoutPrefix.replace(/_/g, " ");
    const mapped = EXERCISE_NAME_TO_SLUG[lower] ?? EXERCISE_NAME_TO_SLUG[spaced];
    if (mapped) {
      return mapped;
    }
    for (const [alias, slug] of Object.entries(EXERCISE_NAME_TO_SLUG)) {
      if (spaced.includes(alias)) {
        return slug;
      }
    }
  }

  const fallback = (exerciseId || exerciseName || "unknown").trim();
  return fallback;
}

export function resolveRulesAssetUrl(
  rawUrl?: string | null,
  exerciseId?: string | null,
  exerciseName?: string | null,
): string {
  const trimmed = (rawUrl ?? "").trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const slug = resolveCanonicalExerciseSlug(exerciseId, exerciseName, trimmed);
  if (CANONICAL_SLUG_SET.has(slug)) {
    return `/models/rules/${slug}_rule.json`;
  }
  if (trimmed.startsWith("/models/rules/") && trimmed.endsWith("_rule.json")) {
    return trimmed;
  }
  const baseName = slug.replace(/_rule$/i, "");
  return `/models/rules/${baseName}_rule.json`;
}

export function resolveDialogueAssetUrl(
  rawUrl?: string | null,
  exerciseId?: string | null,
  exerciseName?: string | null,
): string {
  const trimmed = (rawUrl ?? "").trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const slug = resolveCanonicalExerciseSlug(exerciseId, exerciseName, trimmed);
  if (CANONICAL_SLUG_SET.has(slug)) {
    return `/models/dialogue/${slug}_dialogue.json`;
  }
  if (trimmed.startsWith("/models/dialogue/") && trimmed.endsWith("_dialogue.json")) {
    return trimmed;
  }
  const baseName = slug.replace(/_dialogue$/i, "");
  return `/models/dialogue/${baseName}_dialogue.json`;
}

export function isTimedExerciseSlug(
  exerciseId?: string | null,
  exerciseName?: string | null,
  rulesUrl?: string | null,
): boolean {
  const slug = resolveCanonicalExerciseSlug(exerciseId, exerciseName, rulesUrl).toLowerCase();
  return (
    slug === "plank" ||
    slug === "side_plank" ||
    slug === "tree_pose" ||
    slug.includes("plank") ||
    slug.includes("hold") ||
    slug.includes("wall_sit")
  );
}
