import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAudioCoach } from "@/features/workout/model/use-audio-coach";
import {
  DEFAULT_AUDIO_COOLDOWN_SECONDS,
  getCooldownForSeverity,
  parseMotionRule,
  resolveAudioCooldownSeconds,
} from "@/shared/motion/rule-parser";
import type { ExerciseDialogueFile } from "@/shared/motion/types";

type FakeAudio = {
  currentTime: number;
  onended: (() => void) | null;
  onerror: (() => void) | null;
  pause: ReturnType<typeof vi.fn>;
  play: ReturnType<typeof vi.fn>;
  src: string;
  volume: number;
};

vi.mock("@/features/workout/domain/audio-cache", () => ({
  resolveCachedAudioUrl: (url: string) => Promise.resolve(url),
}));

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 5; i += 1) {
    await Promise.resolve();
  }
}

describe("Dialogue audio_cooldown_seconds resolution", () => {
  it("reads audio_cooldown_seconds from dialogue JSON", () => {
    const dialogue: ExerciseDialogueFile = {
      audio_cooldown_seconds: { danger: 2.0, warning: 4.5 },
      exercise: "chair_dips",
      schema_version: "2.0",
    };

    const resolved = resolveAudioCooldownSeconds(dialogue);
    expect(resolved).toEqual({ danger: 2.0, warning: 4.5 });
    expect(getCooldownForSeverity(resolved, 1)).toBe(4.5);
    expect(getCooldownForSeverity(resolved, 2)).toBe(2.0);
  });

  it("prefers dialogue audio_cooldown_seconds over rule fallback in parseMotionRule", () => {
    const rule = parseMotionRule(
      "chair_dips",
      {
        audio_cooldown_seconds: { danger: 5.0, warning: 8.0 },
        exercise: "chair_dips",
        rules: [],
      },
      {
        audio_cooldown_seconds: { danger: 1.5, warning: 3.0 },
        exercise: "chair_dips",
        schema_version: "2.0",
      },
    );

    expect(rule.audioCooldownSeconds).toEqual({ danger: 1.5, warning: 3.0 });
  });

  it("falls back to defaults when audio_cooldown_seconds is missing or invalid", () => {
    expect(resolveAudioCooldownSeconds(null)).toEqual(DEFAULT_AUDIO_COOLDOWN_SECONDS);
    expect(
      resolveAudioCooldownSeconds({
        audio_cooldown_seconds: { danger: -1, warning: Number.NaN },
      }),
    ).toEqual(DEFAULT_AUDIO_COOLDOWN_SECONDS);
  });
});

describe("useAudioCoach post-speech cooldown", () => {
  let audio: FakeAudio;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    audio = {
      currentTime: 0,
      onended: null,
      onerror: null,
      pause: vi.fn(),
      play: vi.fn(() => Promise.resolve()),
      src: "",
      volume: 1,
    };
    vi.stubGlobal(
      "Audio",
      vi.fn(function FakeAudioCtor() {
        return audio;
      }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("blocks speech #2 while speech #1 is playing and until cooldown elapses after speech #1 ends", async () => {
    const { result } = renderHook(() => useAudioCoach([]));

    // 1. Speech #1 starts playing (warning, cooldown 3.0s)
    act(() => {
      result.current.playCue(
        {
          audioUrl: "https://cdn.test/err_a.mp3",
          code: "ERR_A",
          severity: 1,
          text: "First warning",
        },
        3.0,
      );
    });
    await flushMicrotasks();
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(audio.src).toBe("https://cdn.test/err_a.mp3");

    // 2. While speech #1 is still playing (even after 4s and for a DIFFERENT error code), speech #2 is blocked
    vi.advanceTimersByTime(4000);
    act(() => {
      result.current.playCue(
        {
          audioUrl: "https://cdn.test/err_b.mp3",
          code: "ERR_B",
          severity: 2,
          text: "Second error while first is playing",
        },
        1.5,
      );
    });
    await flushMicrotasks();
    expect(audio.play).toHaveBeenCalledTimes(1);

    // 3. Speech #1 finishes at t = 14,000ms
    act(() => {
      audio.onended?.();
      vi.advanceTimersByTime(250);
    });
    await flushMicrotasks();
    // Nothing queued behind speech #1
    expect(audio.play).toHaveBeenCalledTimes(1);

    // 4. At 1.0s after speech #1 ended (< 1.5s danger cooldown), speech #2 is still blocked
    vi.advanceTimersByTime(750);
    act(() => {
      result.current.playCue(
        {
          audioUrl: "https://cdn.test/err_b.mp3",
          code: "ERR_B",
          severity: 2,
          text: "Danger too soon",
        },
        1.5,
      );
    });
    await flushMicrotasks();
    expect(audio.play).toHaveBeenCalledTimes(1);

    // 5. At 1.6s after speech #1 ended (>= 1.5s danger cooldown, < 3.0s warning cooldown):
    //    warning is still blocked, danger is allowed
    vi.advanceTimersByTime(600);
    act(() => {
      result.current.playCue(
        {
          audioUrl: "https://cdn.test/err_c.mp3",
          code: "ERR_C",
          severity: 1,
          text: "Warning still in cooldown",
        },
        3.0,
      );
    });
    await flushMicrotasks();
    expect(audio.play).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.playCue(
        {
          audioUrl: "https://cdn.test/err_b.mp3",
          code: "ERR_B",
          severity: 2,
          text: "Danger allowed now",
        },
        1.5,
      );
    });
    await flushMicrotasks();
    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(audio.src).toBe("https://cdn.test/err_b.mp3");
  });

  it("resets cooldown state when stopCues is called", async () => {
    const { result } = renderHook(() => useAudioCoach([]));

    act(() => {
      result.current.playCue(
        {
          audioUrl: "https://cdn.test/err_a.mp3",
          code: "ERR_A",
          severity: 1,
          text: "First warning",
        },
        3.0,
      );
    });
    await flushMicrotasks();
    act(() => {
      audio.onended?.();
    });

    // stopCues resets cooldown so a new set can immediately play
    act(() => {
      result.current.stopCues();
      result.current.playCue(
        {
          audioUrl: "https://cdn.test/err_a.mp3",
          code: "ERR_A",
          severity: 1,
          text: "Next set warning",
        },
        3.0,
      );
    });
    await flushMicrotasks();
    expect(audio.play).toHaveBeenCalledTimes(2);
  });
});

describe("playPrerecordedAudio error cooldown", () => {
  let audio: FakeAudio;

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.setSystemTime(20_000);
    audio = {
      currentTime: 0,
      onended: null,
      onerror: null,
      pause: vi.fn(),
      play: vi.fn(() => Promise.resolve()),
      src: "",
      volume: 1,
    };
    vi.stubGlobal(
      "Audio",
      vi.fn(function FakeAudioCtor() {
        return audio;
      }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("blocks overlapping error cues while playing and enforces cooldownGapSec after completion", async () => {
    const { playPrerecordedAudio } = await import("@/features/workout/domain/audio-cues");

    const first = playPrerecordedAudio("https://cdn.test/err_1.mp3", {
      cooldownGapSec: 3.0,
      priority: "error",
    });
    expect(first).toBe(true);
    await flushMicrotasks();

    // Still playing -> blocked
    const overlap = playPrerecordedAudio("https://cdn.test/err_2.mp3", {
      cooldownGapSec: 1.5,
      priority: "error",
    });
    expect(overlap).toBe(false);

    // Finishes -> blocked for cooldownGapSec
    audio.onended?.();
    vi.advanceTimersByTime(1000);
    expect(
      playPrerecordedAudio("https://cdn.test/err_2.mp3", {
        cooldownGapSec: 1.5,
        priority: "error",
      }),
    ).toBe(false);

    // After 1.5s -> allowed
    vi.advanceTimersByTime(600);
    expect(
      playPrerecordedAudio("https://cdn.test/err_2.mp3", {
        cooldownGapSec: 1.5,
        priority: "error",
      }),
    ).toBe(true);
  });
});
