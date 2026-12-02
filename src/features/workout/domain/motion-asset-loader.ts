// Shared rule & dialogue asset loader with in-memory + Cache Storage caching (main thread & worker)

import {
  resolveDialogueAssetUrl,
  resolveRulesAssetUrl,
} from "@/features/workout/domain/motion-asset-url";
import type { ExerciseDialogueFile } from "@/features/workout/model/live-session.types";

const ASSET_CACHE_NAME = "fitai-motion-assets-v2";

const memoryCache = new Map<string, Record<string, any>>();
const inFlight = new Map<string, Promise<Record<string, any> | null>>();

export function clearMotionAssetMemoryCache(): void {
  memoryCache.clear();
  inFlight.clear();
}

export async function hasCachedMotionAsset(url: string): Promise<boolean> {
  if (!url) {
    return false;
  }
  if (memoryCache.has(url)) {
    return true;
  }
  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(ASSET_CACHE_NAME);
      const hit = await cache.match(url);
      return Boolean(hit);
    } catch {
      return false;
    }
  }
  return false;
}

async function fetchAndCacheJson(url: string): Promise<Record<string, any> | null> {
  if (!url) {
    return null;
  }

  const memHit = memoryCache.get(url);
  if (memHit) {
    return memHit;
  }

  const pending = inFlight.get(url);
  if (pending) {
    return pending;
  }

  const task = (async (): Promise<Record<string, any> | null> => {
    // 1. Check Cache Storage first (shared between main thread and Web Worker)
    if (typeof caches !== "undefined") {
      try {
        const cache = await caches.open(ASSET_CACHE_NAME);
        const cachedResp = await cache.match(url);
        if (cachedResp) {
          const parsed = (await cachedResp.json()) as Record<string, any>;
          if (parsed && typeof parsed === "object") {
            memoryCache.set(url, parsed);
            return parsed;
          }
        }
      } catch {
        // Fall through to network fetch
      }
    }

    // 2. Not cached yet -> download from backend / public asset
    if (typeof fetch !== "function") {
      return null;
    }
    try {
      const response = await fetch(url);
      if (!response.ok) {
        return null;
      }
      if (typeof caches !== "undefined") {
        try {
          const cache = await caches.open(ASSET_CACHE_NAME);
          await cache.put(url, response.clone());
        } catch {
          // Ignore cache write failure (e.g. opaque / quota)
        }
      }
      const data = (await response.json()) as Record<string, any>;
      if (data && typeof data === "object") {
        memoryCache.set(url, data);
        return data;
      }
    } catch {
      // Ignore asset fetch failure
    }
    return null;
  })();

  inFlight.set(url, task);
  try {
    return await task;
  } finally {
    inFlight.delete(url);
  }
}

export async function ensureDialogueLoaded(
  rawUrl?: string | null,
  exerciseId?: string | null,
  exerciseName?: string | null,
): Promise<ExerciseDialogueFile | null> {
  const url = resolveDialogueAssetUrl(rawUrl, exerciseId, exerciseName);
  if (!url) {
    return null;
  }
  const data = await fetchAndCacheJson(url);
  return data ? (data as ExerciseDialogueFile) : null;
}

export async function ensureRuleLoaded(
  rawUrl?: string | null,
  exerciseId?: string | null,
  exerciseName?: string | null,
): Promise<Record<string, any> | null> {
  const url = resolveRulesAssetUrl(rawUrl, exerciseId, exerciseName);
  if (!url) {
    return null;
  }
  return fetchAndCacheJson(url);
}

export interface PreloadMotionAssetsOptions {
  mode: "ai" | "solo";
  rulesUrl?: string | null;
  dialogueUrl?: string | null;
  exerciseId?: string | null;
  exerciseName?: string | null;
}

export interface PreloadedMotionAssets {
  rule: Record<string, any> | null;
  dialogue: ExerciseDialogueFile | null;
  ruleUrl: string;
  dialogueUrl: string;
}

// Pre-flight step before starting AI workout (rule + dialogue) or Solo match (dialogue only)
export async function preloadMotionAssets({
  dialogueUrl: rawDialogueUrl,
  exerciseId,
  exerciseName,
  mode,
  rulesUrl: rawRulesUrl,
}: PreloadMotionAssetsOptions): Promise<PreloadedMotionAssets> {
  const dialogueUrl = resolveDialogueAssetUrl(rawDialogueUrl, exerciseId, exerciseName);
  const ruleUrl = mode === "ai" ? resolveRulesAssetUrl(rawRulesUrl, exerciseId, exerciseName) : "";

  if (mode === "solo") {
    const dialogue = await ensureDialogueLoaded(rawDialogueUrl, exerciseId, exerciseName);
    return { dialogue, dialogueUrl, rule: null, ruleUrl: "" };
  }

  const [rule, dialogue] = await Promise.all([
    ensureRuleLoaded(rawRulesUrl, exerciseId, exerciseName),
    ensureDialogueLoaded(rawDialogueUrl, exerciseId, exerciseName),
  ]);
  return { dialogue, dialogueUrl, rule, ruleUrl };
}
