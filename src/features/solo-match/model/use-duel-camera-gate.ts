"use client";

import { useRef, useState } from "react";

import { checkDuelCamera, DUEL_CAMERA_HELP } from "@/features/solo-match/model/duel-readiness";
import { preloadDuelRuntime } from "@/features/solo-match/model/preload-duel-inference";

export function useDuelCameraGate() {
  const checking = useRef(false);
  const [pending, setPending] = useState(false);
  const [cameraError, setCameraError] = useState("");

  async function ensureReady(): Promise<boolean> {
    if (checking.current) return false;
    checking.current = true;
    setPending(true);
    setCameraError("");
    try {
      const result = await checkDuelCamera();
      if (!result.ready) {
        setCameraError(DUEL_CAMERA_HELP[result.reason]);
        return false;
      }
      void preloadDuelRuntime().catch(() => undefined);
      return true;
    } catch {
      setCameraError("The camera tools couldn’t load. Check your connection and try again.");
      return false;
    } finally {
      checking.current = false;
      setPending(false);
    }
  }

  return { cameraError, ensureReady, pending };
}
