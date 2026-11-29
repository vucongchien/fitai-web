import { describe, expect, it } from "vitest";

import { l2Normalize } from "@/features/workout/domain/onnx-reid";
import { type PersonCandidate, UserTargetTracker } from "@/features/workout/domain/user-target-tracker";

function makeEmbedding(dim: number, seed: number): Float32Array {
  const arr = new Float32Array(dim);
  for (let i = 0; i < dim; i += 1) {
    arr[i] = Math.sin(seed + i * 0.1);
  }
  return l2Normalize(arr);
}

describe("UserTargetTracker", () => {
  const userFeat = makeEmbedding(512, 1.0);
  const strangerFeat = makeEmbedding(512, 50.0);

  it("locks largest person initially and persistently follows them regardless of movement", () => {
    const tracker = new UserTargetTracker();

    // Frame 1: Athlete (ID 1) area 300x400 = 120000; Bystander (ID 2) area 100x200 = 20000
    const frame1Candidates: PersonCandidate[] = [
      {
        bbox: { x1: 200, x2: 500, y1: 100, y2: 500 },
        embedding: userFeat,
        id: 1,
        idx: 0,
        keypoints: [],
        score: 0.9,
      },
      {
        bbox: { x1: 10, x2: 110, y1: 10, y2: 210 },
        embedding: strangerFeat,
        id: 2,
        idx: 1,
        keypoints: [],
        score: 0.8,
      },
    ];

    const res1 = tracker.processFrame(frame1Candidates, 1);
    expect(res1.targetIdx).toBe(0);
    expect(tracker.getTargetId()).toBe(1);

    // Frame 2: Athlete moves far away (BBox shrinks to 50x100), while stranger comes closer (200x300)
    const frame2Candidates: PersonCandidate[] = [
      {
        bbox: { x1: 500, x2: 550, y1: 200, y2: 300 }, // smaller area
        embedding: userFeat,
        id: 1,
        idx: 0,
        keypoints: [],
        score: 0.85,
      },
      {
        bbox: { x1: 50, x2: 250, y1: 50, y2: 350 }, // much larger area stranger
        embedding: strangerFeat,
        id: 2,
        idx: 1,
        keypoints: [],
        score: 0.95,
      },
    ];

    const res2 = tracker.processFrame(frame2Candidates, 2);
    // MUST persistently follow Athlete (ID 1), ignoring larger stranger!
    expect(res2.targetIdx).toBe(0);
    expect(tracker.getTargetId()).toBe(1);
    expect(res2.targetCandidate?.id).toBe(1);
  });

  it("blocks stranger from stealing target within 45 frames of occlusion", () => {
    const tracker = new UserTargetTracker({ maxMissingFrames: 45, simThresh: 0.65 });

    // Frame 1: Lock Athlete
    tracker.processFrame([
      {
        bbox: { x1: 200, x2: 500, y1: 100, y2: 500 },
        embedding: userFeat,
        id: 10,
        idx: 0,
        keypoints: [],
        score: 0.9,
      },
    ], 1);

    expect(tracker.getTargetId()).toBe(10);

    // Frame 10: Athlete drops out (occluded), stranger enters scene with different ID 20 & low similarity
    const res10 = tracker.processFrame([
      {
        bbox: { x1: 200, x2: 500, y1: 100, y2: 500 },
        embedding: strangerFeat,
        id: 20,
        idx: 0,
        keypoints: [],
        score: 0.95,
      },
    ], 10);

    // Stranger must be blocked! Target is occluded/searching.
    expect(res10.targetIdx).toBeNull();
    expect(res10.status).toBe("OCCLUDED_SEARCHING");
    expect(res10.candidates[0]!.isTarget).toBe(false);
    expect(tracker.getTargetId()).toBe(10); // ID 10 is still held!
  });

  it("recovers target within 45 frames when true athlete reappears under new tracker ID", () => {
    const tracker = new UserTargetTracker({ maxMissingFrames: 45, simThresh: 0.65 });

    // Lock athlete ID 1
    tracker.processFrame([
      {
        bbox: { x1: 200, x2: 500, y1: 100, y2: 500 },
        embedding: userFeat,
        id: 1,
        idx: 0,
        keypoints: [],
        score: 0.9,
      },
    ], 1);

    // Athlete reappears at frame 30 with new ID 99 (tracker ID switch), matching embedding
    const res30 = tracker.processFrame([
      {
        bbox: { x1: 210, x2: 510, y1: 110, y2: 510 },
        embedding: userFeat,
        id: 99,
        idx: 0,
        keypoints: [],
        score: 0.88,
      },
    ], 30);

    expect(res30.targetIdx).toBe(0);
    expect(res30.targetCandidate?.id).toBe(99);
    expect(tracker.getTargetId()).toBe(99); // Recovered!
  });

  it("releases target lock only after missing for more than 45 frames", () => {
    const tracker = new UserTargetTracker({ maxMissingFrames: 45 });

    // Frame 1: Lock athlete ID 1
    tracker.processFrame([
      {
        bbox: { x1: 200, x2: 500, y1: 100, y2: 500 },
        embedding: userFeat,
        id: 1,
        idx: 0,
        keypoints: [],
        score: 0.9,
      },
    ], 1);

    // Frame 50: Empty scene (missing for 49 frames > 45)
    tracker.processFrame([], 50);

    // Frame 55: New person enters
    const res55 = tracker.processFrame([
      {
        bbox: { x1: 100, x2: 300, y1: 100, y2: 300 },
        embedding: strangerFeat,
        id: 77,
        idx: 0,
        keypoints: [],
        score: 0.9,
      },
    ], 55);

    // Now locks new person after 45 frames timeout
    expect(res55.targetIdx).toBe(0);
    expect(tracker.getTargetId()).toBe(77);
  });
});
