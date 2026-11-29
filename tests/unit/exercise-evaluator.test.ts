import { describe, expect, it } from "vitest";

import {
  calculateAngle2D,
  type ExerciseRuleConfig,
  ExerciseEvaluator,
  type Keypoint2D,
} from "@/features/workout/domain/exercise-evaluator";

describe("calculateAngle2D", () => {
  it("calculates 90 degree angle accurately", () => {
    const a = { x: 0, y: 10 };
    const b = { x: 0, y: 0 };
    const c = { x: 10, y: 0 };
    const angle = calculateAngle2D(a, b, c);
    expect(angle).toBeCloseTo(90, 1);
  });

  it("calculates 180 degree straight line accurately", () => {
    const a = { x: -10, y: 0 };
    const b = { x: 0, y: 0 };
    const c = { x: 10, y: 0 };
    const angle = calculateAngle2D(a, b, c);
    expect(angle).toBeCloseTo(180, 1);
  });
});

describe("ExerciseEvaluator", () => {
  const squatConfig: ExerciseRuleConfig = {
    display_name: "Squat",
    rep_type: "counted",
    phase_detection: {
      metric: "knee_angle",
      thresholds: {
        active: { lte: 100 },
        rest: { gt: 160 },
      },
    },
    rules: [
      {
        description: "Góc gập đầu gối",
        metric: "knee_angle",
        ranges: [
          { comment: "Chuẩn", max: 180, min: 90, severity: 0, status: "Correct" },
          { comment: "Quá sâu", max: 90, min: 40, severity: 1, status: "Warning" },
        ],
      },
    ],
  };

  it("completes a rep when moving through rest -> active -> rest", () => {
    const evaluator = new ExerciseEvaluator(squatConfig);

    // Helper to generate 17 keypoints with specified knee angle
    function makePose(kneeAngle: number): Keypoint2D[] {
      const kpts: Keypoint2D[] = Array.from({ length: 17 }, () => ({ score: 0.9, x: 100, y: 100 }));
      // Left shoulder (5), right shoulder (6)
      kpts[5] = { score: 0.9, x: 100, y: 50 };
      kpts[6] = { score: 0.9, x: 105, y: 50 }; // narrow => side view
      // Left hip (11), Left knee (13), Left ankle (15)
      kpts[11] = { score: 0.9, x: 100, y: 150 };
      kpts[13] = { score: 0.9, x: 100, y: 250 };
      kpts[12] = { score: 0.9, x: 105, y: 150 };
      kpts[14] = { score: 0.9, x: 105, y: 250 };
      if (kneeAngle >= 170) {
        kpts[15] = { score: 0.9, x: 100, y: 350 }; // 180 deg
        kpts[16] = { score: 0.9, x: 105, y: 350 };
      } else if (kneeAngle <= 95) {
        kpts[15] = { score: 0.9, x: 200, y: 250 }; // 90 deg
        kpts[16] = { score: 0.9, x: 205, y: 250 };
      } else {
        kpts[15] = { score: 0.9, x: 150, y: 320 }; // ~135 deg transition
        kpts[16] = { score: 0.9, x: 155, y: 320 };
      }
      return kpts;
    }

    // 1. Standing straight (rest)
    const res1 = evaluator.evaluateFrame(makePose(180));
    expect(res1.phase).toBe("rest");
    expect(res1.repCount).toBe(0);

    // 2. Squat down to active bottom (knee angle ~90 deg <= 100)
    const res2 = evaluator.evaluateFrame(makePose(90));
    expect(res2.phase).toBe("active");
    expect(res2.repCount).toBe(0);

    // 3. Stand back up straight (rest)
    const res3 = evaluator.evaluateFrame(makePose(180));
    expect(res3.phase).toBe("rest");
    expect(res3.repCount).toBe(1);
    expect(res3.newCompletedRep).not.toBeNull();
    expect(res3.newCompletedRep?.count).toBe(1);
  });

  it("accumulates hold time for timed exercises during active correct form", () => {
    const plankConfig: ExerciseRuleConfig = {
      display_name: "Plank",
      rep_type: "timed",
      phase_detection: {
        metric: "body_alignment_angle",
        thresholds: {
          active: { gte: 160 },
          rest: { lt: 140 },
        },
      },
    };

    const evaluator = new ExerciseEvaluator(plankConfig);
    // Pose where body is aligned and elevated
    const kpts: Keypoint2D[] = Array.from({ length: 17 }, () => ({ score: 0.9, x: 100, y: 100 }));
    kpts[5] = { score: 0.9, x: 100, y: 100 }; // shoulder
    kpts[6] = { score: 0.9, x: 105, y: 100 };
    kpts[7] = { score: 0.9, x: 100, y: 150 }; // elbow (support)
    kpts[8] = { score: 0.9, x: 105, y: 150 };
    kpts[9] = { score: 0.9, x: 100, y: 150 }; // wrist
    kpts[10] = { score: 0.9, x: 105, y: 150 };
    kpts[11] = { score: 0.9, x: 200, y: 100 }; // hip
    kpts[12] = { score: 0.9, x: 205, y: 100 };
    kpts[13] = { score: 0.9, x: 260, y: 100 }; // knee
    kpts[14] = { score: 0.9, x: 265, y: 100 };
    kpts[15] = { score: 0.9, x: 320, y: 100 }; // ankle
    kpts[16] = { score: 0.9, x: 325, y: 100 };

    evaluator.evaluateFrame(kpts, 0.5);
    const res = evaluator.evaluateFrame(kpts, 0.5);
    expect(res.repType).toBe("timed");
    expect(res.holdTime).toBeGreaterThanOrEqual(0.5);
  });
});
