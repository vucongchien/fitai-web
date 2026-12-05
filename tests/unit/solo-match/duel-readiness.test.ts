import { afterEach, describe, expect, it, vi } from "vitest";

import { checkDuelCamera } from "@/features/solo-match/model/duel-readiness";

afterEach(() => vi.unstubAllGlobals());

function enableWorkerSupport() {
  vi.stubGlobal("Worker", class {});
  vi.stubGlobal("OffscreenCanvas", class {});
  vi.stubGlobal("createImageBitmap", vi.fn());
}

describe("Solo camera readiness", () => {
  it("releases the probe stream before returning ready", async () => {
    const stop = vi.fn();
    const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
    enableWorkerSupport();
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });

    await expect(checkDuelCamera()).resolves.toEqual({ ready: true });
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: false,
      video: {
        facingMode: "user",
        frameRate: { ideal: 30 },
        height: { ideal: 720 },
        width: { ideal: 1280 },
      },
    });
    expect(stop).toHaveBeenCalledOnce();
  });

  it.each([
    ["NotAllowedError", "permission"],
    ["NotFoundError", "missing"],
    ["NotReadableError", "busy"],
  ])("reports %s as a recoverable camera issue", async (name, reason) => {
    enableWorkerSupport();
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(new DOMException("", name)) },
    });
    await expect(checkDuelCamera()).resolves.toEqual({ ready: false, reason });
  });

  it("skips the camera probe when permission is already granted", async () => {
    enableWorkerSupport();
    const getUserMedia = vi.fn();
    vi.stubGlobal("navigator", {
      mediaDevices: {
        enumerateDevices: vi.fn().mockResolvedValue([{ kind: "videoinput" }]),
        getUserMedia,
      },
      permissions: { query: vi.fn().mockResolvedValue({ state: "granted" }) },
    });
    await expect(checkDuelCamera()).resolves.toEqual({ ready: true });
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("still probes when permission is granted but no camera is listed", async () => {
    enableWorkerSupport();
    const getUserMedia = vi.fn().mockRejectedValue(new DOMException("", "NotFoundError"));
    vi.stubGlobal("navigator", {
      mediaDevices: { enumerateDevices: vi.fn().mockResolvedValue([]), getUserMedia },
      permissions: { query: vi.fn().mockResolvedValue({ state: "granted" }) },
    });
    await expect(checkDuelCamera()).resolves.toEqual({ ready: false, reason: "missing" });
  });

  it("does not open the camera when OffscreenCanvas is missing", async () => {
    enableWorkerSupport();
    vi.stubGlobal("OffscreenCanvas", undefined);
    const getUserMedia = vi.fn();
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    await expect(checkDuelCamera()).resolves.toEqual({ ready: false, reason: "unsupported" });
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("reports an unsupported browser without a camera API", async () => {
    vi.stubGlobal("navigator", {});
    await expect(checkDuelCamera()).resolves.toEqual({ ready: false, reason: "unsupported" });
  });
});
