"use client";

import { useRef, useState } from "react";

import {
  checkDuelCamera,
  DUEL_CAMERA_HELP,
  type DuelCameraIssue,
} from "@/features/solo-match/model/duel-readiness";
import { preloadDuelRuntime } from "@/features/solo-match/model/preload-duel-inference";

export type DuelCameraGateIssue = DuelCameraIssue | "loadFailed";

const CAMERA_LOAD_FAILED = "The camera tools couldn’t load. Check your connection and try again.";

export function useDuelCameraGate() {
  const checking = useRef(false);
  const [pending, setPending] = useState(false);
  const [cameraIssue, setCameraIssue] = useState<DuelCameraGateIssue | null>(null);
  const cameraError =
    cameraIssue === null
      ? ""
      : cameraIssue === "loadFailed"
        ? CAMERA_LOAD_FAILED
        : DUEL_CAMERA_HELP[cameraIssue];

  async function ensureReady(): Promise<boolean> {
    if (checking.current) return false;
    checking.current = true;
    setPending(true);
    setCameraIssue(null);
    try {
      const result = await checkDuelCamera();
      if (!result.ready) {
        setCameraIssue(result.reason);
        return false;
      }
      void preloadDuelRuntime().catch(() => undefined);
      return true;
    } catch {
      setCameraIssue("loadFailed");
      return false;
    } finally {
      checking.current = false;
      setPending(false);
    }
  }

  return { cameraError, cameraIssue, ensureReady, pending };
}
