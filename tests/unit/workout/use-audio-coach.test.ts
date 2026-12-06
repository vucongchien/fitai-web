import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Playlist } from "@/features/workout/model/live-session.types";

vi.mock("@/features/workout/domain/audio-cues", () => ({
  cancelAllSpeech: vi.fn(),
  playSyntheticCueTone: vi.fn(),
  speakText: vi.fn(),
}));

import { cancelAllSpeech } from "@/features/workout/domain/audio-cues";
import { useAudioCoach } from "@/features/workout/model/use-audio-coach";

const samplePlaylists: Playlist[] = [
  {
    id: "pl-1",
    name: "Pump",
    tracks: [
      { id: "t-1", title: "Track 1", artist: "AI", url: "/audio/1.mp3", durationSec: 120 },
      { id: "t-2", title: "Track 2", artist: "AI", url: "/audio/2.mp3", durationSec: 150 },
    ],
  },
];

describe("useAudioCoach", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("initializes with default volume 0.7 and no selected playlist", () => {
    const { result } = renderHook(() => useAudioCoach(samplePlaylists));
    expect(result.current.volume).toBe(0.7);
    expect(result.current.playlistId).toBeNull();
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.audioUnavailable).toBe(false);
  });

  it("reads stored volume and playlistId from localStorage", () => {
    localStorage.setItem("fitai-live-music-volume", "0.4");
    localStorage.setItem("fitai-live-playlist", "pl-1");

    const { result } = renderHook(() => useAudioCoach(samplePlaylists));
    expect(result.current.volume).toBe(0.4);
    expect(result.current.playlistId).toBe("pl-1");
  });

  it("cancels speech on stopAll()", () => {
    const { result } = renderHook(() => useAudioCoach(samplePlaylists));
    act(() => {
      result.current.stopAll();
    });
    expect(cancelAllSpeech).toHaveBeenCalled();
  });
});
