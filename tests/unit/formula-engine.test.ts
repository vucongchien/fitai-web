import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  computeFacingDir,
  evaluateFormula,
  type FormulaComputeConfig,
  type KeypointLike,
} from "@/features/workout/domain/formula-engine";
import { CANONICAL_EXERCISE_SLUGS } from "@/features/workout/domain/motion-asset-url";

function makeStandingKeypoints(
  overrides: Record<number, Partial<KeypointLike>> = {},
): KeypointLike[] {
  const base: KeypointLike[] = [
    { index: 0, visibility: 0.95, x: 320, y: 80 }, // nose
    { index: 1, visibility: 0.95, x: 315, y: 75 },
    { index: 2, visibility: 0.95, x: 325, y: 75 },
    { index: 3, visibility: 0.95, x: 310, y: 82 }, // left_ear
    { index: 4, visibility: 0.95, x: 330, y: 82 }, // right_ear
    { index: 5, visibility: 0.95, x: 300, y: 160 }, // left_shoulder
    { index: 6, visibility: 0.95, x: 340, y: 160 }, // right_shoulder
    { index: 7, visibility: 0.95, x: 290, y: 240 }, // left_elbow
    { index: 8, visibility: 0.95, x: 350, y: 240 }, // right_elbow
    { index: 9, visibility: 0.95, x: 290, y: 310 }, // left_wrist
    { index: 10, visibility: 0.95, x: 350, y: 310 }, // right_wrist
    { index: 11, visibility: 0.95, x: 305, y: 300 }, // left_hip
    { index: 12, visibility: 0.95, x: 335, y: 300 }, // right_hip
    { index: 13, visibility: 0.95, x: 305, y: 420 }, // left_knee
    { index: 14, visibility: 0.95, x: 335, y: 420 }, // right_knee
    { index: 15, visibility: 0.95, x: 305, y: 540 }, // left_ankle
    { index: 16, visibility: 0.95, x: 335, y: 540 }, // right_ankle
  ];
  for (const [idxStr, patch] of Object.entries(overrides)) {
    const idx = Number(idxStr);
    if (base[idx]) {
      base[idx] = { ...base[idx], ...patch };
    }
  }
  return base;
}

describe("FormulaEngine (100% Formula-Driven AST Interpreter)", () => {
  it("evaluates 3-point knee angle formula accurately (~90 deg and ~180 deg)", () => {
    const compute: FormulaComputeConfig = {
      formula:
        "rad2deg(acos(clamp(dot(P[11]-P[13], P[15]-P[13]) / (norm(P[11]-P[13]) * norm(P[15]-P[13]) + 1e-6), -1, 1)))",
      joints: [11, 13, 15],
      mirror_joints: [12, 14, 16],
      side_mode: "best_conf",
    };

    const straight = makeStandingKeypoints();
    expect(evaluateFormula(straight, compute)).toBeCloseTo(180, 1);

    const bent90 = makeStandingKeypoints({
      11: { x: 200, y: 420 },
      13: { x: 305, y: 420 },
      15: { x: 305, y: 540 },
    });
    expect(evaluateFormula(bent90, compute)).toBeCloseTo(90, 1);
  });

  it("selects higher-confidence side in best_conf mode using mirror_joints", () => {
    const compute: FormulaComputeConfig = {
      formula: "angle3p(P[11], P[13], P[15])",
      joints: [11, 13, 15],
      mirror_joints: [12, 14, 16],
      side_mode: "best_conf",
    };

    const kpts = makeStandingKeypoints({
      11: { visibility: 0.3, x: 305, y: 300 },
      13: { visibility: 0.3, x: 305, y: 420 },
      15: { visibility: 0.3, x: 305, y: 540 },
      // Right side bent at 90 deg with higher confidence
      12: { visibility: 0.98, x: 200, y: 420 },
      14: { visibility: 0.98, x: 305, y: 420 },
      16: { visibility: 0.98, x: 305, y: 540 },
    });

    expect(evaluateFormula(kpts, compute)).toBeCloseTo(90, 1);
  });

  it("evaluates midpoint side_mode and falls back to fallback_joints when ankles are occluded", () => {
    const compute: FormulaComputeConfig = {
      fallback_joints: [13, 5],
      fallback_mirror_joints: [14, 6],
      formula: "rad2deg(asin(clamp(abs(P[5].y - P[15].y) / (norm(P[5] - P[15]) + 1e-6), 0, 1)))",
      joints: [15, 5],
      mirror_joints: [16, 6],
      side_mode: "midpoint",
    };

    const kpts = makeStandingKeypoints({
      15: { visibility: 0.05 },
      16: { visibility: 0.05 },
    });
    const incline = evaluateFormula(kpts, compute);
    expect(incline).not.toBeNull();
    expect(incline!).toBeGreaterThan(80);
  });

  it("evaluates ternary + lerp_y line deviation formula (Plank hip sag vs hip pike)", () => {
    const sagCompute: FormulaComputeConfig = {
      formula:
        "(P[11].y > lerp_y(P[5], P[15], P[11].x)) ? max(0, 180 - angle3p(P[5], P[11], P[15])) : 0",
      joints: [5, 11, 15],
      mirror_joints: [6, 12, 16],
      side_mode: "best_conf",
    };

    const flatPlank = makeStandingKeypoints({
      5: { x: 150, y: 300 },
      11: { x: 300, y: 300 },
      15: { x: 450, y: 300 },
    });
    expect(evaluateFormula(flatPlank, sagCompute)).toBeCloseTo(0, 1);

    // Sagging hip: larger y (lower on screen)
    const saggingPlank = makeStandingKeypoints({
      5: { x: 150, y: 300 },
      11: { x: 300, y: 360 },
      15: { x: 450, y: 300 },
    });
    expect(evaluateFormula(saggingPlank, sagCompute)!).toBeGreaterThan(30);

    // Piking hip: smaller y (higher on screen) -> sag formula returns 0
    const pikingPlank = makeStandingKeypoints({
      5: { x: 150, y: 300 },
      11: { x: 300, y: 240 },
      15: { x: 450, y: 300 },
    });
    expect(evaluateFormula(pikingPlank, sagCompute)).toBe(0);
  });

  it("evaluates array literal [0, -1], baseline_y[i], and facing_dir context variables", () => {
    const axisCompute: FormulaComputeConfig = {
      formula: "rad2deg(acos(clamp(dot(P[5]-P[11], [0, -1]) / (norm(P[5]-P[11]) + 1e-6), -1, 1)))",
      joints: [5, 11],
      mirror_joints: [6, 12],
      side_mode: "midpoint",
    };
    const upright = makeStandingKeypoints();
    expect(evaluateFormula(upright, axisCompute)).toBeCloseTo(0, 1);

    const travelCompute: FormulaComputeConfig = {
      formula: "max(0, (P[11].y - baseline_y[11]) / (norm(P[5] - P[11]) + 1e-6))",
      joint: 11,
      mirror_joint: 12,
    };
    const lowered = makeStandingKeypoints({ 11: { y: 370 }, 12: { y: 370 } });
    const travel = evaluateFormula(lowered, travelCompute, {
      baselinesY: { 11: 300, 12: 300 },
    });
    expect(travel).not.toBeNull();
    expect(travel!).toBeGreaterThan(0.3);

    const facingRight = makeStandingKeypoints({
      11: { x: 250 },
      12: { x: 250 },
      13: { x: 310 },
      14: { x: 310 },
    });
    expect(computeFacingDir(facingRight)).toBe(1.0);
  });

  it("rejects unsafe or unknown identifiers, prototype access, and excessive recursion depth", () => {
    const kpts = makeStandingKeypoints();
    expect(evaluateFormula(kpts, { formula: "eval('1+1')" })).toBeNull();
    expect(evaluateFormula(kpts, { formula: "window.location" })).toBeNull();
    expect(evaluateFormula(kpts, { formula: "unknownFn(P[5])" })).toBeNull();
    expect(evaluateFormula(kpts, { formula: "P[5].constructor" })).toBeNull();
    const deepNested = `${"(".repeat(40)}1${")".repeat(40)}`;
    expect(evaluateFormula(kpts, { formula: deepNested })).toBeNull();
  });

  it("compiles and evaluates every formula in all 12 v2 rule JSON files without errors", () => {
    const kpts = makeStandingKeypoints();
    const baselinesY = {
      5: 160,
      6: 160,
      9: 310,
      10: 310,
      11: 300,
      12: 300,
      13: 420,
      14: 420,
      15: 540,
      16: 540,
    };

    for (const slug of CANONICAL_EXERCISE_SLUGS) {
      const rulePath = path.resolve(process.cwd(), `public/models/rules/${slug}_rule.json`);
      const raw = JSON.parse(fs.readFileSync(rulePath, "utf-8"));
      expect(raw.schema_version).toBe("2.0");

      const phaseVal = evaluateFormula(kpts, raw.phase_detection.compute, { baselinesY });
      expect(phaseVal).not.toBeNull();
      expect(Number.isFinite(phaseVal!)).toBe(true);

      for (const prereq of raw.prerequisites ?? []) {
        const val = evaluateFormula(kpts, prereq.compute, { baselinesY });
        expect(val).not.toBeNull();
      }

      if (raw.required_rep_travel?.compute) {
        const val = evaluateFormula(kpts, raw.required_rep_travel.compute, { baselinesY });
        expect(val).not.toBeNull();
      }

      for (const rule of raw.rules ?? []) {
        const val = evaluateFormula(kpts, rule.compute, { baselinesY });
        expect(val).not.toBeNull();
      }
    }
  });
});
