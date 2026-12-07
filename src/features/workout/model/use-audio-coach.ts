"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import { resolveCachedAudioUrl } from "@/features/workout/domain/audio-cache";
import { cancelAllSpeech, playSyntheticCueTone } from "@/features/workout/domain/audio-cues";
import type { CoachCue, MusicTrack, Playlist } from "@/features/workout/model/live-session.types";

/** Background music + spoken coaching cues for the session. */

/** Music drops to 30% of its level while the coach talks (a 70% reduction). */
const DUCK_FACTOR = 0.3;
const DUCK_FADE_MS = 120;

const VOLUME_STORAGE_KEY = "fitai-live-music-volume";
const PLAYLIST_STORAGE_KEY = "fitai-live-playlist";

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore
  }
}

function getInitialVolume(): number {
  if (typeof window === "undefined") return 0.7;
  const stored = Number(readStored(VOLUME_STORAGE_KEY));
  return Number.isFinite(stored) && stored > 0 && stored <= 1 ? stored : 0.7;
}

function getInitialPlaylistId(playlists: Playlist[]): string | null {
  if (typeof window === "undefined") return null;
  const stored = readStored(PLAYLIST_STORAGE_KEY);
  return stored && playlists.some((entry) => entry.id === stored) ? stored : null;
}

export function useAudioCoach(playlists: Playlist[]) {
  const [playlistId, setPlaylistId] = useState<string | null>(() =>
    getInitialPlaylistId(playlists),
  );
  const [trackIndex, setTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(getInitialVolume);
  const [cueText, setCueText] = useState<string | null>(null);
  /** True once an asset failed — the UI can explain the silence. */
  const [audioUnavailable, setAudioUnavailable] = useState(false);

  const musicRef = useRef<HTMLAudioElement | null>(null);
  const cueRef = useRef<HTMLAudioElement | null>(null);
  const cueQueue = useRef<CoachCue[]>([]);
  const cuePlaying = useRef(false);
  const cuePlayToken = useRef(0);
  const lastCueAt = useRef<Record<string, number>>({});
  const lastCueFinishedAt = useRef(0);
  const volumeRef = useRef(volume);
  const nextRef = useRef<() => void>(() => {});

  const playlist = useMemo(
    () => playlists.find((entry) => entry.id === playlistId) ?? null,
    [playlistId, playlists],
  );
  const track: MusicTrack | null = playlist?.tracks[trackIndex] ?? null;

  const ensureMusicElement = useCallback((): HTMLAudioElement => {
    if (musicRef.current) {
      return musicRef.current;
    }
    const element = new Audio();
    element.preload = "auto";
    element.volume = volumeRef.current;
    element.addEventListener("error", () => setAudioUnavailable(true));
    element.addEventListener("ended", () => nextRef.current());
    musicRef.current = element;
    return element;
  }, []);

  /** Load and play the current track. Safe to call repeatedly. */
  const startTrack = useCallback(
    (nextTrack: MusicTrack | null) => {
      if (!nextTrack) {
        return;
      }
      const element = ensureMusicElement();
      const url = new URL(nextTrack.url, window.location.origin).toString();
      if (element.src !== url) {
        element.src = url;
      }
      element.volume = cuePlaying.current ? volumeRef.current * DUCK_FACTOR : volumeRef.current;
      void element.play().then(
        () => setIsPlaying(true),
        () => {
          // Autoplay blocked or file missing — stay quiet, never block the workout.
          setIsPlaying(false);
          setAudioUnavailable(true);
        },
      );
    },
    [ensureMusicElement],
  );

  const next = useCallback(() => {
    if (!playlist || playlist.tracks.length === 0) {
      return;
    }
    const nextIdx = (trackIndex + 1) % playlist.tracks.length;
    setTrackIndex(nextIdx);
    if (isPlaying) {
      startTrack(playlist.tracks[nextIdx]);
    }
  }, [isPlaying, playlist, startTrack, trackIndex]);
  nextRef.current = next;

  const previous = useCallback(() => {
    if (!playlist || playlist.tracks.length === 0) {
      return;
    }
    const prevIdx = (trackIndex - 1 + playlist.tracks.length) % playlist.tracks.length;
    setTrackIndex(prevIdx);
    if (isPlaying) {
      startTrack(playlist.tracks[prevIdx]);
    }
  }, [isPlaying, playlist, startTrack, trackIndex]);

  const play = useCallback(() => {
    if (!track) {
      return;
    }
    startTrack(track);
  }, [startTrack, track]);

  const pause = useCallback(() => {
    musicRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const toggle = useCallback(() => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  }, [isPlaying, pause, play]);

  const selectPlaylist = useCallback(
    (id: string, options?: { autoplay?: boolean }) => {
      setPlaylistId(id);
      setTrackIndex(0);
      writeStored(PLAYLIST_STORAGE_KEY, id);
      if (options?.autoplay !== false) {
        const chosen = playlists.find((entry) => entry.id === id);
        startTrack(chosen?.tracks[0] ?? null);
      }
    },
    [playlists, startTrack],
  );

  const changeVolume = useCallback((value: number) => {
    const clamped = Math.min(1, Math.max(0, value));
    setVolume(clamped);
    writeStored(VOLUME_STORAGE_KEY, String(clamped));
  }, []);

  // --- coaching cues ------------------------------------------------------

  const duckMusic = useCallback((ducked: boolean) => {
    const element = musicRef.current;
    if (!element) {
      return;
    }
    const target = ducked ? volumeRef.current * DUCK_FACTOR : volumeRef.current;
    // Short ramp so the dip does not click.
    const steps = 4;
    const from = element.volume;
    let step = 0;
    const timer = window.setInterval(() => {
      step += 1;
      element.volume = from + ((target - from) * step) / steps;
      if (step >= steps) {
        window.clearInterval(timer);
      }
    }, DUCK_FADE_MS / steps);
  }, []);

  const drainCueQueue = useCallback(() => {
    if (cuePlaying.current) {
      return;
    }
    const cue = cueQueue.current.shift();
    if (!cue) {
      duckMusic(false);
      setCueText(null);
      return;
    }

    cuePlaying.current = true;
    cuePlayToken.current += 1;
    const myToken = cuePlayToken.current;
    setCueText(cue.text);
    duckMusic(true);

    const element = cueRef.current ?? new Audio();
    cueRef.current = element;
    element.volume = 1;

    const finish = () => {
      if (cuePlayToken.current !== myToken) {
        return;
      }
      element.onended = null;
      element.onerror = null;
      lastCueFinishedAt.current = Date.now();
      cuePlaying.current = false;
      window.setTimeout(() => drainCueQueue(), 200);
    };

    const fallbackToTone = () => {
      if (cuePlayToken.current !== myToken) {
        return;
      }
      setAudioUnavailable(true);
      playSyntheticCueTone(cue.severity === 2 ? "warning" : "good");
      finish();
    };

    void resolveCachedAudioUrl(cue.audioUrl).then(
      (resolvedUrl) => {
        if (!cuePlaying.current || cuePlayToken.current !== myToken) {
          return;
        }
        element.src = resolvedUrl;
        element.onended = finish;
        element.onerror = fallbackToTone;
        void element.play().catch(fallbackToTone);
      },
      () => fallbackToTone(),
    );
  }, [duckMusic]);

  /** Queue a cue with global post-speech and per-code cooldown. */
  const playCue = useCallback(
    (cue: CoachCue, cooldownSec = 0) => {
      const now = Date.now();
      if (cooldownSec > 0) {
        if (cuePlaying.current) {
          return;
        }
        const cooldownMs = cooldownSec * 1000;
        if (now - lastCueFinishedAt.current < cooldownMs) {
          return;
        }
        const last = lastCueAt.current[cue.code] ?? 0;
        if (now - last < cooldownMs) {
          return;
        }
      }
      lastCueAt.current[cue.code] = now;

      // A severe correction jumps the queue — FR-CC-04 wants it inside 500ms.
      if (cue.severity === 2) {
        cueQueue.current.unshift(cue);
      } else {
        cueQueue.current.push(cue);
      }
      drainCueQueue();
    },
    [drainCueQueue],
  );

  const stopCues = useCallback(() => {
    cuePlayToken.current += 1;
    cueQueue.current = [];
    cuePlaying.current = false;
    lastCueFinishedAt.current = 0;
    lastCueAt.current = {};
    if (cueRef.current) {
      cueRef.current.onended = null;
      cueRef.current.onerror = null;
      cueRef.current.pause();
      cueRef.current.currentTime = 0;
      cueRef.current.src = "";
    }
    setCueText((prev) => (prev === null ? prev : null));
    cancelAllSpeech();
  }, []);

  const stopAll = useCallback(() => {
    stopCues();
    musicRef.current?.pause();
    setIsPlaying((prev) => (prev ? false : prev));
  }, [stopCues]);

  return useMemo(
    () => ({
      playlists,
      playlist,
      playlistId,
      track,
      isPlaying,
      volume,
      cueText,
      audioUnavailable,
      hasMusic: playlists.length > 0,
      selectPlaylist,
      play,
      pause,
      toggle,
      next,
      previous,
      changeVolume,
      playCue,
      stopCues,
      stopAll,
    }),
    [
      playlists,
      playlist,
      playlistId,
      track,
      isPlaying,
      volume,
      cueText,
      audioUnavailable,
      selectPlaylist,
      play,
      pause,
      toggle,
      next,
      previous,
      changeVolume,
      playCue,
      stopCues,
      stopAll,
    ],
  );
}

export type AudioCoach = ReturnType<typeof useAudioCoach>;
