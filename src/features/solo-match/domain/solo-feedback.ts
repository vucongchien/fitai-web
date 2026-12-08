import {
  getSystemCueAudioUrl,
  mapCueToSpokenText,
  playPrerecordedAudio,
  playSyntheticCueTone,
} from "@/features/workout/domain/audio-cues";
import type { AppLocale } from "@/features/workout/model/live-session.types";

export function isReducedMotionPreferred(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function triggerSoloHaptic(pattern: number | number[]): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }
  if (isReducedMotionPreferred()) {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore on browsers that block vibration without recent gesture
  }
}

let lastSpokenText = "";
let lastSpokenTimeMs = 0;
const SPEECH_COOLDOWN_MS = 3500;

export function speakSoloAudioCue(
  cue: string,
  muted = false,
  locale: AppLocale = "vi",
  cooldownSec?: number,
  onEnd?: () => void,
): void {
  if (muted || !cue || typeof window === "undefined") {
    onEnd?.();
    return;
  }
  const normalized = mapCueToSpokenText(cue, locale).trim();
  if (!normalized) {
    onEnd?.();
    return;
  }
  const now = Date.now();
  const cooldownMs =
    typeof cooldownSec === "number" && Number.isFinite(cooldownSec) && cooldownSec >= 0
      ? cooldownSec * 1000
      : SPEECH_COOLDOWN_MS;
  if (normalized === lastSpokenText && now - lastSpokenTimeMs < cooldownMs * 2) {
    onEnd?.();
    return;
  }
  if (now - lastSpokenTimeMs < cooldownMs) {
    onEnd?.();
    return;
  }

  const systemUrl = getSystemCueAudioUrl(cue, locale);
  if (systemUrl) {
    const spoken = playPrerecordedAudio(systemUrl, {
      cooldownGapSec: cooldownSec ?? 2.0,
      onEnd,
      priority: "error",
    });
    if (spoken) {
      lastSpokenText = normalized;
      lastSpokenTimeMs = now;
    } else {
      onEnd?.();
    }
    return;
  }

  playSyntheticCueTone("warning");
  lastSpokenText = normalized;
  lastSpokenTimeMs = now;
  onEnd?.();
}
