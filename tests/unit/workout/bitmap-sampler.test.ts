import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BitmapSampler, computeRoiCrop } from "@/features/workout/domain/bitmap-sampler";

describe("computeRoiCrop", () => {
  it("returns null when fewer than 5 keypoints have score >= 0.3", () => {
    const kps = [
      { x: 100, y: 100, score: 0.9 },
      { x: 200, y: 200, score: 0.9 },
      { x: 150, y: 150, score: 0.1 },
    ];
    expect(computeRoiCrop(kps, 640, 480)).toBeNull();
  });

  it("returns null when bounding box is smaller than 20x20", () => {
    const kps = Array.from({ length: 6 }, (_, i) => ({
      x: 100 + i,
      y: 100 + i,
      score: 0.9,
    }));
    expect(computeRoiCrop(kps, 640, 480)).toBeNull();
  });

  it("returns null when padded crop covers >= 85% of source frame", () => {
    const kps = [
      { x: 20, y: 20, score: 0.9 },
      { x: 620, y: 20, score: 0.9 },
      { x: 20, y: 460, score: 0.9 },
      { x: 620, y: 460, score: 0.9 },
      { x: 320, y: 240, score: 0.9 },
    ];
    expect(computeRoiCrop(kps, 640, 480)).toBeNull();
  });

  it("returns rounded CropRect for a valid mid-frame pose", () => {
    const kps = [
      { x: 200, y: 100, score: 0.9 },
      { x: 300, y: 100, score: 0.9 },
      { x: 200, y: 250, score: 0.9 },
      { x: 300, y: 250, score: 0.9 },
      { x: 250, y: 175, score: 0.9 },
    ];
    const crop = computeRoiCrop(kps, 640, 480);
    expect(crop).not.toBeNull();
    expect(crop!.x).toBeGreaterThanOrEqual(0);
    expect(crop!.y).toBeGreaterThanOrEqual(0);
    expect(crop!.width).toBeGreaterThan(100);
    expect(crop!.height).toBeGreaterThan(150);
  });
});

describe("BitmapSampler", () => {
  const originalOffscreenCanvas = globalThis.OffscreenCanvas;

  beforeEach(() => {
    const mockCtx = {
      imageSmoothingEnabled: false,
      imageSmoothingQuality: "low",
      fillStyle: "",
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(64 * 64 * 4) })),
    };
    globalThis.OffscreenCanvas = class {
      getContext() {
        return mockCtx;
      }
    } as unknown as typeof OffscreenCanvas;
  });

  afterEach(() => {
    globalThis.OffscreenCanvas = originalOffscreenCanvas;
  });

  it("returns null and closes bitmap when source dimensions are 0", () => {
    const sampler = new BitmapSampler(64, 64);
    const close = vi.fn();
    const res = sampler.grab({ width: 0, height: 0, close } as unknown as ImageBitmap);
    expect(res).toBeNull();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("grabs letterboxed frame and closes bitmap", () => {
    const sampler = new BitmapSampler(64, 64);
    const close = vi.fn();
    const res = sampler.grab({ width: 640, height: 480, close } as unknown as ImageBitmap, {
      x: 100,
      y: 50,
      width: 200,
      height: 200,
    });
    expect(close).toHaveBeenCalledTimes(1);
    expect(res).not.toBeNull();
    expect(res?.cropOffset).toEqual({ x: 100, y: 50 });
  });
});
