import { resolveDialogueAssetUrl, resolveRulesAssetUrl } from "@fitai/motion/asset-url";
import { parseMotionRule } from "@fitai/motion/rule-parser";

import type { MobileClients } from "../api/clients";
import { requireServerUrl } from "../api/clients";

async function jsonAsset(path: string, signal: AbortSignal) {
  const origin = requireServerUrl(process.env.EXPO_PUBLIC_ASSET_URL, "Asset URL");
  const url = new URL(path, origin);
  if (
    url.origin !== origin ||
    !url.pathname.endsWith(".json") ||
    url.username ||
    url.password ||
    url.hash
  )
    throw new Error("Motion rules must be JSON assets on your configured HTTPS asset server.");
  const response = await fetch(url.href, { signal, redirect: "error" });
  if (!response.ok) throw new Error("The exercise rules could not be downloaded.");
  const text = await response.text();
  if (text.length > 262144) throw new Error("The exercise rules are too large.");
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("The exercise rules are invalid.");
  return value;
}
export async function loadMotionRule(
  clients: MobileClients,
  exerciseId: string,
  exerciseName: string,
  signal: AbortSignal,
) {
  const spec = await clients.workouts.getMotionSpecification(
    { exerciseId, coachPersonality: "default" },
    { signal },
  );
  if (!spec.localRulesUrl)
    throw new Error(
      "Camera tracking is not configured for this exercise. Use the manual recorder.",
    );
  const [rule, dialogue] = await Promise.all([
    jsonAsset(resolveRulesAssetUrl(spec.localRulesUrl, exerciseId, exerciseName), signal),
    spec.dialogueEngineUrl
      ? jsonAsset(
          resolveDialogueAssetUrl(spec.dialogueEngineUrl, exerciseId, exerciseName),
          signal,
        ).catch(() => null)
      : Promise.resolve(null),
  ]);
  return parseMotionRule(exerciseId, rule, dialogue, spec.recommendedCameraAngle || "side");
}
