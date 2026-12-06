import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useCameraStream } from "@/features/workout/model/use-camera-stream";

describe("useCameraStream", () => {
  const originalMediaDevices = navigator.mediaDevices;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  beforeEach(() => {
    vi.clearAllMocks();
    URL.createObjectURL = vi.fn(() => "blob:mock-video");
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: originalMediaDevices,
    });
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it("starts in idle state and reports unavailable when mediaDevices is missing", async () => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: undefined,
    });

    const { result } = renderHook(() => useCameraStream());
    expect(result.current.state).toBe("idle");

    let ok = true;
    await act(async () => {
      ok = await result.current.start();
    });
    expect(ok).toBe(false);
    expect(result.current.state).toBe("unavailable");
  });

  it("transitions to ready when getUserMedia succeeds and stops tracks on stop()", async () => {
    const stopTrack = vi.fn();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: stopTrack }],
        }),
      },
    });

    const { result } = renderHook(() => useCameraStream());
    let ok = false;
    await act(async () => {
      ok = await result.current.start("environment");
    });

    expect(ok).toBe(true);
    expect(result.current.state).toBe("ready");

    act(() => {
      result.current.stop();
    });
    expect(stopTrack).toHaveBeenCalledTimes(1);
    expect(result.current.state).toBe("idle");
  });

  it("loads custom video file and cleans up object URL on stop", () => {
    const { result } = renderHook(() => useCameraStream());
    const file = new File(["video"], "test.mp4", { type: "video/mp4" });

    act(() => {
      result.current.loadVideoFile(file);
    });

    expect(result.current.isCustomVideo).toBe(true);
    expect(result.current.customVideoSrc).toBe("blob:mock-video");
    expect(result.current.state).toBe("ready");

    act(() => {
      result.current.stop();
    });

    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-video");
    expect(result.current.isCustomVideo).toBe(false);
    expect(result.current.state).toBe("idle");
  });
});
