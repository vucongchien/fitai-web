// Shared rule & dialogue asset loader with in-memory + Cache Storage SWR caching (main thread & worker)

import type { ExerciseDialogueFile } from "@/features/workout/model/live-session.types";
import { resolveDialogueAssetUrl, resolveRulesAssetUrl } from "@/shared/motion/asset-url";

const ASSET_CACHE_NAME = "fitai-motion-assets-v3";
const ASSET_FETCH_TIMEOUT_MS = 3000;
const FAILED_FETCH_COOLDOWN_MS = 15_000;

type MotionJsonAsset = Record<string, unknown>;

const memoryCache = new Map<string, MotionJsonAsset>();
const inFlight = new Map<string, Promise<MotionJsonAsset | null>>();
const revalidatedUrls = new Set<string>();
const failedFetchTimestamps = new Map<string, number>();

export function clearMotionAssetMemoryCache(): void {
  memoryCache.clear();
  inFlight.clear();
  revalidatedUrls.clear();
  failedFetchTimestamps.clear();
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

async function fetchWithTimeout(
  url: string,
  timeoutMs = ASSET_FETCH_TIMEOUT_MS,
): Promise<Response | null> {
  if (typeof fetch !== "function") {
    return null;
  }
  const hasAbort = typeof AbortController !== "undefined";
  const controller = hasAbort ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const response = controller
      ? await fetch(url, { cache: "no-cache", signal: controller.signal })
      : await fetch(url, { cache: "no-cache" });
    return response;
  } catch {
    return null;
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

async function fetchNetworkAndStore(url: string): Promise<MotionJsonAsset | null> {
  const response = await fetchWithTimeout(url);
  if (!response || !response.ok) {
    failedFetchTimestamps.set(url, Date.now());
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
  try {
    const data = (await response.json()) as MotionJsonAsset;
    if (data && typeof data === "object") {
      failedFetchTimestamps.delete(url);
      memoryCache.set(url, data);
      revalidatedUrls.add(url);
      return data;
    }
  } catch {
    // Ignore malformed JSON
  }
  failedFetchTimestamps.set(url, Date.now());
  return null;
}

function scheduleBackgroundRevalidation(url: string): void {
  if (revalidatedUrls.has(url) || inFlight.has(url)) {
    return;
  }
  revalidatedUrls.add(url);
  void fetchNetworkAndStore(url).catch(() => {});
}

async function fetchAndCacheJson(url: string): Promise<MotionJsonAsset | null> {
  if (!url) {
    return null;
  }

  const memHit = memoryCache.get(url);
  if (memHit) {
    scheduleBackgroundRevalidation(url);
    return memHit;
  }

  const failedAt = failedFetchTimestamps.get(url);
  if (failedAt !== undefined && Date.now() - failedAt < FAILED_FETCH_COOLDOWN_MS) {
    return null;
  }

  const pending = inFlight.get(url);
  if (pending) {
    return pending;
  }

  const task = (async (): Promise<MotionJsonAsset | null> => {
    // 1. Check Cache Storage first (shared between main thread and Web Worker) + SWR revalidation
    if (typeof caches !== "undefined") {
      try {
        const cache = await caches.open(ASSET_CACHE_NAME);
        const cachedResp = await cache.match(url);
        if (cachedResp) {
          const parsed = (await cachedResp.json()) as MotionJsonAsset;
          if (parsed && typeof parsed === "object") {
            memoryCache.set(url, parsed);
            scheduleBackgroundRevalidation(url);
            return parsed;
          }
        }
      } catch {
        // Fall through to network fetch
      }
    }

    // 2. Not cached yet -> download with timeout from backend / public asset
    return fetchNetworkAndStore(url);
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
  return data ? (data as unknown as ExerciseDialogueFile) : null;
}

export async function ensureRuleLoaded(
  rawUrl?: string | null,
  exerciseId?: string | null,
  exerciseName?: string | null,
): Promise<MotionJsonAsset | null> {
  const url = resolveRulesAssetUrl(rawUrl, exerciseId, exerciseName);
  if (!url) {
    return null;
  }
  return fetchAndCacheJson(url);
}

export interface PreloadMotionAssetsResult {
  dialogue: ExerciseDialogueFile | null;
  dialogueUrl: string;
  rule: MotionJsonAsset | null;
  ruleUrl: string;
}

// Pre-flight check: solo loads dialogue only; ai loads rule + dialogue in parallel
export async function preloadMotionAssets(options: {
  dialogueUrl?: string | null;
  exerciseId?: string | null;
  exerciseName?: string | null;
  mode: "ai" | "solo";
  rulesUrl?: string | null;
}): Promise<PreloadMotionAssetsResult> {
  const resolvedDialogueUrl = resolveDialogueAssetUrl(
    options.dialogueUrl,
    options.exerciseId,
    options.exerciseName,
  );
  const resolvedRuleUrl =
    options.mode === "ai"
      ? resolveRulesAssetUrl(options.rulesUrl, options.exerciseId, options.exerciseName)
      : "";

  const [rule, dialogue] = await Promise.all([
    resolvedRuleUrl ? fetchAndCacheJson(resolvedRuleUrl) : Promise.resolve(null),
    resolvedDialogueUrl ? fetchAndCacheJson(resolvedDialogueUrl) : Promise.resolve(null),
  ]);

  return {
    dialogue: dialogue ? (dialogue as unknown as ExerciseDialogueFile) : null,
    dialogueUrl: resolvedDialogueUrl,
    rule,
    ruleUrl: resolvedRuleUrl,
  };
}
