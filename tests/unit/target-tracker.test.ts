import { describe, expect, it } from "vitest";

import {
  cosineSimilarity,
  IoUTracker,
  normalizeL2,
  UserTargetTracker,
} from "@/features/workout/domain/target-tracker";
import { calculateIoU, decodeYoloPoseMulti } from "@/features/workout/domain/onnx-decode";
import { inferCameraView, SkeletonPoint } from "@/features/workout/domain/rule-evaluator";

describe("IoUTracker", () => {
  it("maintains track ID for overlapping boxes across frames", () => {
    const tracker = new IoUTracker(30, 0.3);

    const frame1Boxes = [{ cx: 100, cy: 100, w: 50, h: 100, x1: 75, x2: 125, y1: 50, y2: 150 }];
    const tracks1 = tracker.update(frame1Boxes);
    expect(tracks1).toHaveLength(1);
    const id1 = tracks1[0]!.trackId;

    // Frame 2: slight movement
    const frame2Boxes = [{ cx: 105, cy: 102, w: 50, h: 100, x1: 80, x2: 130, y1: 52, y2: 152 }];
    const tracks2 = tracker.update(frame2Boxes);
    expect(tracks2).toHaveLength(1);
    expect(tracks2[0]!.trackId).toBe(id1);
  });

  it("assigns different track IDs for non-overlapping boxes", () => {
    const tracker = new IoUTracker(30, 0.3);

    const frame1Boxes = [
      { cx: 100, cy: 100, w: 50, h: 100, x1: 75, x2: 125, y1: 50, y2: 150 },
      { cx: 400, cy: 100, w: 50, h: 100, x1: 375, x2: 425, y1: 50, y2: 150 },
    ];
    const tracks = tracker.update(frame1Boxes);
    expect(tracks).toHaveLength(2);
    expect(tracks[0]!.trackId).not.toBe(tracks[1]!.trackId);
  });
});

describe("Cosine Similarity & L2 Normalization", () => {
  it("calculates correct similarity for identical and orthogonal vectors", () => {
    const v1 = new Float32Array([1, 0, 0]);
    const v2 = new Float32Array([1, 0, 0]);
    const v3 = new Float32Array([0, 1, 0]);

    expect(cosineSimilarity(v1, v2)).toBeCloseTo(1.0);
    expect(cosineSimilarity(v1, v3)).toBeCloseTo(0.0);
  });

  it("normalizes vectors to unit length", () => {
    const v = new Float32Array([3, 4]);
    const norm = normalizeL2(v);
    expect(norm[0]).toBeCloseTo(0.6);
    expect(norm[1]).toBeCloseTo(0.8);
  });
});

describe("UserTargetTracker", () => {
  it("locks largest area person on initial frame", () => {
    const tracker = new UserTargetTracker(30, 0.65, 45);

    const candidates = [
      {
        bbox: { cx: 100, cy: 100, h: 50, w: 50, x1: 75, x2: 125, y1: 75, y2: 125 }, // Area 2500
        embedding: new Float32Array([1, 0, 0]),
        index: 0,
        trackId: 1,
      },
      {
        bbox: { cx: 300, cy: 200, h: 100, w: 80, x1: 260, x2: 340, y1: 150, y2: 250 }, // Area 8000 (largest)
        embedding: new Float32Array([0.8, 0.6, 0]),
        index: 1,
        trackId: 2,
      },
    ];

    const res = tracker.processFrame(candidates, 1);
    expect(res.targetId).toBe(2);
    expect(res.targetIndex).toBe(1);
    expect(res.status).toBe("LOCKED");
  });

  it("sticks to target ID even when other people appear", () => {
    const tracker = new UserTargetTracker(30, 0.65, 45);
    const embTarget = new Float32Array([1, 0, 0]);
    const embStranger = new Float32Array([0, 1, 0]);

    // Initial frame: Lock trackId 1
    tracker.processFrame(
      [
        {
          bbox: { cx: 200, cy: 200, h: 100, w: 80, x1: 160, x2: 240, y1: 150, y2: 250 },
          embedding: embTarget,
          index: 0,
          trackId: 1,
        },
      ],
      1,
    );

    // Next frame: Stranger with trackId 2 appears (even with larger box)
    const frame2Res = tracker.processFrame(
      [
        {
          bbox: { cx: 200, cy: 200, h: 100, w: 80, x1: 160, x2: 240, y1: 150, y2: 250 },
          embedding: embTarget,
          index: 0,
          trackId: 1,
        },
        {
          bbox: { cx: 400, cy: 200, h: 150, w: 100, x1: 350, x2: 450, y1: 125, y2: 275 }, // bigger box
          embedding: embStranger,
          index: 1,
          trackId: 2,
        },
      ],
      2,
    );

    expect(frame2Res.targetId).toBe(1);
    expect(frame2Res.targetIndex).toBe(0);
    expect(frame2Res.candidates[0]!.isTarget).toBe(true);
    expect(frame2Res.candidates[1]!.isTarget).toBe(false);
  });

  it("recovers target using similarity within 45 frames when ID changed", () => {
    const tracker = new UserTargetTracker(30, 0.65, 45);
    const embTarget = new Float32Array([1, 0, 0]);

    // Lock ID 1
    tracker.processFrame(
      [
        {
          bbox: { cx: 200, cy: 200, h: 100, w: 80, x1: 160, x2: 240, y1: 150, y2: 250 },
          embedding: embTarget,
          index: 0,
          trackId: 1,
        },
      ],
      1,
    );

    // Frame 10: ID 1 is lost (e.g. occlusion), new trackId 5 appears with same embedding
    const res = tracker.processFrame(
      [
        {
          bbox: { cx: 210, cy: 200, h: 100, w: 80, x1: 170, x2: 250, y1: 150, y2: 250 },
          embedding: new Float32Array([0.98, 0.1, 0]), // Sim > 0.9
          index: 0,
          trackId: 5,
        },
      ],
      10,
    );

    expect(res.targetId).toBe(5);
    expect(res.targetIndex).toBe(0);
    expect(res.status).toBe("LOCKED");
  });

  it("rejects strangers with low similarity within 45 frames", () => {
    const tracker = new UserTargetTracker(30, 0.65, 45);
    const embTarget = new Float32Array([1, 0, 0]);

    // Lock ID 1
    tracker.processFrame(
      [
        {
          bbox: { cx: 200, cy: 200, h: 100, w: 80, x1: 160, x2: 240, y1: 150, y2: 250 },
          embedding: embTarget,
          index: 0,
          trackId: 1,
        },
      ],
      1,
    );

    // Target disappears, stranger with low similarity (0.1) appears
    const res = tracker.processFrame(
      [
        {
          bbox: { cx: 200, cy: 200, h: 100, w: 80, x1: 160, x2: 240, y1: 150, y2: 250 },
          embedding: new Float32Array([0.1, 0.99, 0]),
          index: 0,
          trackId: 9,
        },
      ],
      5,
    );

    expect(res.targetIndex).toBeNull();
    expect(res.status).toBe("SEARCHING");
    expect(res.candidates[0]!.isTarget).toBe(false);
  });

  it("resets and re-locks largest person after 45 frames of continuous absence", () => {
    const tracker = new UserTargetTracker(30, 0.65, 45);
    const embTarget = new Float32Array([1, 0, 0]);

    // Lock ID 1
    tracker.processFrame(
      [
        {
          bbox: { cx: 200, cy: 200, h: 100, w: 80, x1: 160, x2: 240, y1: 150, y2: 250 },
          embedding: embTarget,
          index: 0,
          trackId: 1,
        },
      ],
      1,
    );

    // Target is missing for 46 frames
    for (let f = 2; f <= 46; f += 1) {
      tracker.processFrame([], f);
    }

    // Frame 47: A completely new person appears (different embedding)
    const newPersonEmb = new Float32Array([0, 1, 0]);
    const res = tracker.processFrame(
      [
        {
          bbox: { cx: 300, cy: 300, h: 120, w: 90, x1: 255, x2: 345, y1: 240, y2: 360 },
          embedding: newPersonEmb,
          index: 0,
          trackId: 12,
        },
      ],
      47,
    );

    // Should automatically re-lock the new person without needing similarity threshold!
    expect(res.targetId).toBe(12);
    expect(res.targetIndex).toBe(0);
    expect(res.status).toBe("TIMEOUT_RESET");
  });
});

describe("decodeYoloPoseMulti", () => {
  it("decodes multiple persons with NMS", () => {
    const numChannels = 56;
    const numAnchors = 4;
    const output = new Float32Array(numChannels * numAnchors);

    // Anchor 0: Person 1 at (100, 100), score 0.9
    output[4 * numAnchors + 0] = 0.9;
    output[0 * numAnchors + 0] = 100;
    output[1 * numAnchors + 0] = 100;
    output[2 * numAnchors + 0] = 50;
    output[3 * numAnchors + 0] = 80;

    // Anchor 1: Duplicate box of Person 1 with high overlap (IoU > 0.8), score 0.85
    output[4 * numAnchors + 1] = 0.85;
    output[0 * numAnchors + 1] = 102;
    output[1 * numAnchors + 1] = 101;
    output[2 * numAnchors + 1] = 50;
    output[3 * numAnchors + 1] = 80;

    // Anchor 2: Person 2 at (400, 400), score 0.8
    output[4 * numAnchors + 2] = 0.8;
    output[0 * numAnchors + 2] = 400;
    output[1 * numAnchors + 2] = 400;
    output[2 * numAnchors + 2] = 50;
    output[3 * numAnchors + 2] = 80;

    // Anchor 3: Below threshold score 0.1
    output[4 * numAnchors + 3] = 0.1;

    const persons = decodeYoloPoseMulti(output, numChannels, numAnchors, 17, 0.25, 0.45);
    // Duplicate anchor 1 should be suppressed by NMS!
    expect(persons).toHaveLength(2);
    expect(persons[0]!.score).toBeCloseTo(0.9);
    expect(persons[1]!.score).toBeCloseTo(0.8);
  });
});

describe("inferCameraView", () => {
  it("detects front view when shoulder ratio >= 0.35", () => {
    const landmarkMap = new Map<number, SkeletonPoint>();
    landmarkMap.set(5, { index: 5, visibility: 0.9, x: 200, y: 150 });
    landmarkMap.set(6, { index: 6, visibility: 0.9, x: 250, y: 150 }); // dx = 50
    landmarkMap.set(11, { index: 11, visibility: 0.9, x: 210, y: 250 });
    landmarkMap.set(12, { index: 12, visibility: 0.9, x: 240, y: 250 }); // dx = 30
    // torso length = 100, shoulder ratio = 50/100 = 0.5 >= 0.35 -> front
    expect(inferCameraView(landmarkMap, 100, 0.5)).toBe("front");
  });

  it("detects side view when shoulder ratio < 0.35 and hip ratio < 0.32", () => {
    const landmarkMap = new Map<number, SkeletonPoint>();
    landmarkMap.set(5, { index: 5, visibility: 0.9, x: 200, y: 150 });
    landmarkMap.set(6, { index: 6, visibility: 0.9, x: 215, y: 150 }); // dx = 15
    landmarkMap.set(11, { index: 11, visibility: 0.9, x: 200, y: 250 });
    landmarkMap.set(12, { index: 12, visibility: 0.9, x: 212, y: 250 }); // dx = 12
    // torso length = 100, sh_ratio = 0.15, hip_ratio = 0.12 -> side
    expect(inferCameraView(landmarkMap, 100, 0.5)).toBe("side");
  });
});
