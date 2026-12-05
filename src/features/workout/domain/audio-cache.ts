// Client-side Cache Storage + Blob URL cache & two-tier preloader for workout MP3 assets.

import {
  getCountAudioUrl,
  getLifecycleAudioUrl,
  getSystemCueAudioUrl,
  type LifecycleCueCode,
  SYSTEM_CUE_AUDIO_KEYS_LIST,
} from "@/features/workout/domain/audio-urls";
import { ensureDialogueLoaded } from "@/features/workout/domain/motion-asset-loader";
import type {
  AppLocale,
  CoachingStyle,
  VoiceFeedbackMetric,
} from "@/features/workout/model/live-session.types";
import { CANONICAL_EXERCISE_SLUGS } from "@/shared/motion/asset-url";
import { extractLocalizedStyleEntry } from "@/shared/motion/rule-parser";

const AUDIO_CACHE_NAME = "fitai-workout-audio-v1";
const AUDIO_FETCH_TIMEOUT_MS = 8000;

const memoryBlobUrls = new Map<string, string>();
const inFlightFetches = new Map<string, Promise<string>>();
const scheduledBgKeys = new Set<string>();

function normalizeAudioUrl(rawUrl: string): string {
  if (!rawUrl) {
    return "";
  }
  if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://") || rawUrl.startsWith("blob:")) {
    return rawUrl;
  }
  if (typeof window !== "undefined") {
    return new URL(rawUrl, window.location.origin).toString();
  }
  return rawUrl;
}

function isSaveDataEnabled(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(conn?.saveData);
}

async function fetchAudioWithTimeout(url: string): Promise<Response | null> {
  if (typeof fetch !== "function") {
    return null;
  }
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), AUDIO_FETCH_TIMEOUT_MS) : null;
  try {
    const resp = await fetch(url, {
      mode: "cors",
      signal: controller?.signal,
    });
    return resp.ok ? resp : null;
  } catch {
    return null;
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

async function isCachedInStorage(url: string): Promise<boolean> {
  if (memoryBlobUrls.has(url)) {
    return true;
  }
  if (typeof caches === "undefined") {
    return false;
  }
  try {
    const cache = await caches.open(AUDIO_CACHE_NAME);
    const hit = await cache.match(url);
    return Boolean(hit);
  } catch {
    return false;
  }
}

export async function resolveCachedAudioUrl(rawUrl: string): Promise<string> {
  const url = normalizeAudioUrl(rawUrl);
  if (!url || url.startsWith("blob:") || typeof window === "undefined") {
    return url;
  }

  const memHit = memoryBlobUrls.get(url);
  if (memHit) {
    return memHit;
  }

  const existing = inFlightFetches.get(url);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<string> => {
    // 1. Check Cache Storage first
    if (typeof caches !== "undefined") {
      try {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        const cachedResp = await cache.match(url);
        if (cachedResp) {
          const blob = await cachedResp.blob();
          if (blob.size > 0) {
            const blobUrl = URL.createObjectURL(blob);
            memoryBlobUrls.set(url, blobUrl);
            return blobUrl;
          }
        }
      } catch {
        // Fall through to network
      }
    }

    // 2. Download from S3 / network and persist to Cache Storage
    const resp = await fetchAudioWithTimeout(url);
    if (!resp) {
      return url;
    }

    if (typeof caches !== "undefined") {
      try {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        await cache.put(url, resp.clone());
      } catch {
        // Ignore quota / storage errors
      }
    }

    try {
      const blob = await resp.blob();
      if (blob.size > 0) {
        const blobUrl = URL.createObjectURL(blob);
        memoryBlobUrls.set(url, blobUrl);
        return blobUrl;
      }
    } catch {
      // Ignore blob conversion errors
    }
    return url;
  })();

  inFlightFetches.set(url, task);
  try {
    return await task;
  } finally {
    inFlightFetches.delete(url);
  }
}

export async function preloadAudioUrls(
  urls: string[],
  options: { concurrency?: number; respectSaveData?: boolean } = {},
): Promise<void> {
  if (typeof window === "undefined" || urls.length === 0) {
    return;
  }
  if (options.respectSaveData && isSaveDataEnabled()) {
    return;
  }

  const unique = Array.from(new Set(urls.map(normalizeAudioUrl).filter(Boolean)));
  const concurrency = Math.max(1, options.concurrency ?? 2);
  let idx = 0;

  async function worker(): Promise<void> {
    while (idx < unique.length) {
      const current = unique[idx];
      idx += 1;
      if (!current) {
        continue;
      }
      if (await isCachedInStorage(current)) {
        continue;
      }
      const resp = await fetchAudioWithTimeout(current);
      if (resp && typeof caches !== "undefined") {
        try {
          const cache = await caches.open(AUDIO_CACHE_NAME);
          await cache.put(current, resp);
        } catch {
          // Ignore quota errors
        }
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, unique.length) }, () => worker()));
}

export function extractDialogueAudioUrls(
  feedbacks: Record<string, VoiceFeedbackMetric> | null | undefined,
  locale: AppLocale = "vi",
  style: CoachingStyle = "normal",
): string[] {
  if (!feedbacks) {
    return [];
  }
  const urls: string[] = [];
  for (const metric of Object.values(feedbacks)) {
    const severities = metric?.severities;
    if (!severities) {
      continue;
    }
    for (const block of [severities.warning, severities.danger]) {
      if (!block?.styles) {
        continue;
      }
      const entry = extractLocalizedStyleEntry(block.styles[style] ?? block.styles.normal, locale);
      if (entry.url) {
        urls.push(entry.url);
      }
    }
  }
  return Array.from(new Set(urls));
}

export async function preloadExerciseDialogueAudio(
  feedbacks: Record<string, VoiceFeedbackMetric> | null | undefined,
  locale: AppLocale = "vi",
  style: CoachingStyle = "normal",
): Promise<void> {
  const urls = extractDialogueAudioUrls(feedbacks, locale, style);
  if (urls.length === 0) {
    return;
  }
  await preloadAudioUrls(urls, { concurrency: 4, respectSaveData: false });
}

const ESSENTIAL_COUNTS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27,
  28, 29, 30, 40, 45, 50, 60,
];

const LIFECYCLE_CODES: LifecycleCueCode[] = [
  "set_start",
  "set_end",
  "rest_start",
  "workout_complete",
  "ready_3",
  "ready_2",
  "ready_1",
  "go",
];

export function scheduleBackgroundWorkoutAudioPreload(
  locale: AppLocale = "vi",
  style: CoachingStyle = "normal",
): void {
  if (typeof window === "undefined" || isSaveDataEnabled()) {
    return;
  }
  const key = `${locale}:${style}`;
  if (scheduledBgKeys.has(key)) {
    return;
  }
  scheduledBgKeys.add(key);

  const run = async () => {
    try {
      const coreUrls: string[] = [
        ...LIFECYCLE_CODES.map((code) => getLifecycleAudioUrl(code, locale)),
        ...ESSENTIAL_COUNTS.map((n) => getCountAudioUrl(n, locale)).filter((u): u is string =>
          Boolean(u),
        ),
        ...SYSTEM_CUE_AUDIO_KEYS_LIST.map((k) => getSystemCueAudioUrl(k, locale)).filter(
          (u): u is string => Boolean(u),
        ),
      ];
      await preloadAudioUrls(coreUrls, { concurrency: 2, respectSaveData: true });

      // Preload remaining canonical exercises' dialogue audio for the active (locale, style)
      for (const slug of CANONICAL_EXERCISE_SLUGS) {
        if (isSaveDataEnabled()) {
          break;
        }
        const dialogue = await ensureDialogueLoaded(null, slug, slug);
        if (dialogue?.voice_feedbacks) {
          const urls = extractDialogueAudioUrls(dialogue.voice_feedbacks, locale, style);
          await preloadAudioUrls(urls, { concurrency: 2, respectSaveData: true });
        }
      }
    } catch {
      // Background preload is best-effort and must never surface errors
    }
  };

  const idleWindow = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  window.setTimeout(() => {
    if (typeof idleWindow.requestIdleCallback === "function") {
      idleWindow.requestIdleCallback(() => void run(), { timeout: 5000 });
    } else {
      void run();
    }
  }, 2500);
}
