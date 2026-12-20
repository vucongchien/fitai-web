import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { isTimedExercise } from "@/features/workout/domain/session-guards";
import { isPoseMatchingStencil } from "@/features/workout/ui/live/pose-stencil-overlay";
import { CANONICAL_EXERCISE_SLUGS } from "@/shared/motion/asset-url";
import {
  EdgeRefereeSession,
  keypointsToSkeletonPoints,
  resolvePhaseRomBounds,
} from "@/shared/motion/edge-referee";
import { evaluateMotionRule, type SkeletonPoint } from "@/shared/motion/rule-evaluator";
import { parseMotionRule } from "@/shared/motion/rule-parser";

function makeBaseSkeleton(rightSideDominant = false): SkeletonPoint[] {
  const visL = rightSideDominant ? 0.15 : 0.96;
  const visR = rightSideDominant ? 0.98 : 0.92;
  return Array.from({ length: 17 }, (_, i) => ({
    index: i,
    visibility: i === 0 ? 0.98 : i % 2 === 0 ? visR : visL,
    x: 0.5,
    y: 0.5,
    z: 0,
  }));
}

function setBilateral(
  pts: SkeletonPoint[],
  leftIdx: number,
  rightIdx: number,
  x: number,
  y: number,
  spreadX = 0,
): void {
  const left = pts[leftIdx];
  const right = pts[rightIdx];
  if (left) {
    left.x = x - spreadX;
    left.y = y;
  }
  if (right) {
    right.x = x + spreadX;
    right.y = y;
  }
}

function pointFromAngle(
  gx: number,
  gy: number,
  px: number,
  py: number,
  lenSeg: number,
  angleDeg: number,
  dirSign: number,
): [number, number] {
  const baseAngle = Math.atan2(gy - py, gx - px);
  const targetAngle = baseAngle + dirSign * ((angleDeg * Math.PI) / 180.0);
  return [px + lenSeg * Math.cos(targetAngle), py + lenSeg * Math.sin(targetAngle)];
}

function loadRuleAndDialogue(slug: string, lang: "vi" | "en" = "vi") {
  const ruleFile = path.resolve(process.cwd(), `public/models/rules/${slug}_rule.json`);
  const diagFile = path.resolve(process.cwd(), `public/models/dialogue/${slug}_dialogue.json`);
  const rawRule = JSON.parse(fs.readFileSync(ruleFile, "utf-8"));
  const rawDiag = JSON.parse(fs.readFileSync(diagFile, "utf-8"));
  return parseMotionRule(slug, rawRule, rawDiag, "auto", lang);
}

describe("EdgeRefereeSession v2 (100% Formula-Driven Rule Engine)", () => {
  it("keeps unscorable frames out of scores and ROM", () => {
    const rule = loadRuleAndDialogue("squat", "vi");
    const session = new EdgeRefereeSession(rule, {
      cameraAngle: "side",
      lang: "vi",
      style: "normal",
    });
    const obscured = makeBaseSkeleton().map((p) => ({ ...p, visibility: 0 }));
    expect(session.getAverageFormScore()).toBeNull();
    expect(evaluateMotionRule([], rule).formScore).toBeNull();
    expect(evaluateMotionRule(obscured, rule).formScore).toBeNull();
    for (let i = 1; i <= 10; i++) {
      expect(session.processFrame(obscured, i * 50, "side")).toMatchObject({
        formScore: null,
        rom: null,
        isValidForm: false,
      });
    }
    expect(session.buildSetTelemetry(0)).toMatchObject({
      formScore: null,
      averageRom: null,
      countedReps: 0,
    });
  });

  it("parses all 12 v2 exercises cleanly with valid compute.formula and dialogue maps", () => {
    for (const slug of CANONICAL_EXERCISE_SLUGS) {
      const rule = loadRuleAndDialogue(slug, "vi");
      expect(rule.schemaVersion).toBe("2.0");
      expect(rule.phaseDetection).not.toBeNull();
      expect(rule.phaseDetection?.compute.formula.length).toBeGreaterThan(5);
      expect(rule.rules.length).toBeGreaterThan(0);
      expect(rule.voiceFeedbacks).toBeDefined();

      const expectedTimed = slug === "plank" || slug === "side_plank" || slug === "tree_pose";
      const bounds = resolvePhaseRomBounds(rule);
      expect(bounds.startDeg !== bounds.endDeg).toBe(!expectedTimed);
      expect(rule.challengeType).toBe(expectedTimed ? "DURATION" : "REPS");
      expect(
        isTimedExercise(
          {
            durationSeconds: 0,
            equipment: 0 as any,
            exerciseId: slug,
            formCues: [],
            hasAiSupported: true,
            images: [],
            instructions: [],
            isWeighted: false,
            name: rule.displayName,
            notes: "",
            phase: "main",
            restExerciseSec: 60,
            restSetSec: 60,
            targetReps: 0,
            targetRpe: 7,
            targetSets: 1,
            targetWeightKg: 0,
            commonMistakes: [],
          },
          { rep_type: rule.repType === "timed" ? "timed" : "rep" },
        ),
      ).toBe(expectedTimed);
    }
  });

  it("counts clean Squat reps, detects forward lean, and switches dialogue language dynamically (vi <-> en)", () => {
    const squatRule = loadRuleAndDialogue("squat", "vi");
    const session = new EdgeRefereeSession(squatRule, {
      cameraAngle: "side",
      lang: "vi",
      style: "normal",
    });

    const makeSquatPose = (kneeDeg: number, leanDeg: number, rightDominant = false) => {
      const pts = makeBaseSkeleton(rightDominant);
      const ax = 0.5;
      const ay = 0.9;
      const kx = 0.52;
      const ky = 0.72;
      setBilateral(pts, 15, 16, ax, ay);
      setBilateral(pts, 13, 14, kx, ky);
      const [hx, hy] = pointFromAngle(ax, ay, kx, ky, 0.2, kneeDeg, -1);
      setBilateral(pts, 11, 12, hx, hy);
      const leanRad = (leanDeg * Math.PI) / 180;
      setBilateral(pts, 5, 6, hx + 0.26 * Math.sin(leanRad), hy - 0.26 * Math.cos(leanRad));
      return pts;
    };

    // 2 clean reps (including right-side dominant on rep 2)
    let nowMs = 1000;
    for (let rep = 0; rep < 2; rep++) {
      const rightDom = rep === 1;
      for (let i = 0; i <= 10; i++) {
        nowMs += 50;
        const deg = 172 - (i / 10) * (172 - 85);
        session.processFrame(makeSquatPose(deg, 5, rightDom), nowMs, "side");
      }
      for (let i = 9; i >= 0; i--) {
        nowMs += 50;
        const deg = 172 - (i / 10) * (172 - 85);
        session.processFrame(makeSquatPose(deg, 5, rightDom), nowMs, "side");
      }
    }
    expect(session.getConfirmedValue()).toBe(2);
    const before = session.getAverageFormScore();
    expect(before).not.toBeNull();
    expect(session.processFrame([], (nowMs += 50), "side").formScore).toBeNull();
    expect(session.getAverageFormScore()).toBe(before);

    // Fault detection in Vietnamese (leanDeg = 32 keeps standing prereq >= 45° while exceeding 25° danger lean)
    let lastSnap = session.processFrame(makeSquatPose(85, 32), (nowMs += 50), "side");
    for (let i = 0; i < 4; i++) {
      lastSnap = session.processFrame(makeSquatPose(85, 32), (nowMs += 50), "side");
    }
    expect(lastSnap.detectedErrors).toContain("ERR_TORSO_FORWARD_LEAN");
    expect(lastSnap.audioCue).toContain("Thân trên đổ gập");

    // Switch language to English + strict style on the fly
    session.setLang("en");
    session.setStyle("strict");
    const enSnap = session.processFrame(makeSquatPose(85, 32), (nowMs += 50), "side");
    expect(enSnap.detectedErrors).toContain("ERR_TORSO_FORWARD_LEAN");
    expect(enSnap.audioCue).toContain("Chest up");
  });

  it("emits localized ERR_INCORRECT_DEPTH on Squat half-rep without counting a rep", () => {
    const squatRule = loadRuleAndDialogue("squat", "en");
    const session = new EdgeRefereeSession(squatRule, {
      cameraAngle: "side",
      lang: "en",
      style: "normal",
    });

    const makeSquatPose = (kneeDeg: number) => {
      const pts = makeBaseSkeleton(false);
      const ax = 0.5;
      const ay = 0.9;
      const kx = 0.52;
      const ky = 0.72;
      setBilateral(pts, 15, 16, ax, ay);
      setBilateral(pts, 13, 14, kx, ky);
      const [hx, hy] = pointFromAngle(ax, ay, kx, ky, 0.2, kneeDeg, -1);
      setBilateral(pts, 11, 12, hx, hy);
      setBilateral(pts, 5, 6, hx + 0.02, hy - 0.26);
      return pts;
    };

    let nowMs = 1000;
    let sawDepthWarning = false;
    for (let i = 0; i <= 8; i++) {
      nowMs += 50;
      const deg = 172 - (i / 8) * (172 - 125);
      const snap = session.processFrame(makeSquatPose(deg), nowMs, "side");
      if (snap.detectedErrors.includes("ERR_INCORRECT_DEPTH")) {
        sawDepthWarning = true;
      }
    }
    for (let i = 7; i >= 0; i--) {
      nowMs += 50;
      const deg = 172 - (i / 8) * (172 - 125);
      const snap = session.processFrame(makeSquatPose(deg), nowMs, "side");
      if (snap.detectedErrors.includes("ERR_INCORRECT_DEPTH")) {
        sawDepthWarning = true;
      }
    }

    expect(session.getConfirmedValue()).toBe(0);
    expect(sawDepthWarning).toBe(true);
  });

  it("handles Plank timed hold: standing (REST) -> flat Plank (ACTIVE, counts 3s) -> hip sag (pauses) -> resumes to 6s", () => {
    const plankRule = loadRuleAndDialogue("plank", "vi");
    const plankRef = new EdgeRefereeSession(plankRule, {
      cameraAngle: "side",
      lang: "vi",
      style: "normal",
    });

    const makeFlatPlank = (hipOffsetY: number) => {
      const pts = makeBaseSkeleton(false);
      setBilateral(pts, 5, 6, 0.75, 0.6); // shoulder
      setBilateral(pts, 7, 8, 0.75, 0.72); // elbow directly below shoulder (90 deg)
      setBilateral(pts, 9, 10, 0.87, 0.72); // wrist forward
      setBilateral(pts, 11, 12, 0.48, 0.6 + hipOffsetY); // hip
      setBilateral(pts, 13, 14, 0.34, 0.6); // knee
      setBilateral(pts, 15, 16, 0.2, 0.6); // ankle
      return pts;
    };

    let nowMs = 1000;
    // Standing upright -> blocked by horizontal body prerequisite (not ACTIVE, hold = 0)
    const standingPts = makeBaseSkeleton(false);
    setBilateral(standingPts, 5, 6, 0.5, 0.25);
    setBilateral(standingPts, 11, 12, 0.5, 0.55);
    setBilateral(standingPts, 13, 14, 0.5, 0.75);
    setBilateral(standingPts, 15, 16, 0.5, 0.95);
    const standSnap = plankRef.processFrame(standingPts, nowMs, "side");
    expect(standSnap.repPhase).not.toBe("ACTIVE");
    expect(standSnap.holdDurationSeconds).toBe(0);

    // 3+ seconds of clean flat plank
    for (let i = 0; i < 65; i++) {
      nowMs += 50;
      plankRef.processFrame(makeFlatPlank(0), nowMs, "side");
    }
    expect(plankRef.getConfirmedValue()).toBe(3);

    // Hip sagging (~22 deg, still in ACTIVE phase >= 132 deg) -> pauses hold timer and triggers ERR_HIP_SAG_ANGLE
    let sagSnap = plankRef.processFrame(makeFlatPlank(0.06), (nowMs += 50), "side");
    for (let i = 0; i < 60; i++) {
      nowMs += 50;
      sagSnap = plankRef.processFrame(makeFlatPlank(0.06), nowMs, "side");
    }
    expect(sagSnap.detectedErrors).toContain("ERR_HIP_SAG_ANGLE");
    expect(plankRef.getConfirmedValue()).toBe(3);

    // Resume clean flat plank -> reaches 6s
    for (let i = 0; i < 65; i++) {
      nowMs += 50;
      plankRef.processFrame(makeFlatPlank(0), nowMs, "side");
    }
    expect(plankRef.getConfirmedValue()).toBe(6);
  });

  it("enforces required_rep_travel on Push-up (blocks fake arm-waving without shoulder vertical travel)", () => {
    const pushUpRule = loadRuleAndDialogue("push_up", "vi");
    const session = new EdgeRefereeSession(pushUpRule, {
      cameraAngle: "side",
      lang: "vi",
      style: "normal",
    });

    const makeHorizontalPushUp = (elbowDeg: number, shoulderDropY: number) => {
      const pts = makeBaseSkeleton(false);
      const sy = 0.5 + shoulderDropY;
      setBilateral(pts, 5, 6, 0.75, sy);
      setBilateral(pts, 11, 12, 0.48, 0.5 + shoulderDropY * 0.5);
      setBilateral(pts, 13, 14, 0.34, 0.5);
      setBilateral(pts, 15, 16, 0.2, 0.5);
      // Place elbow and wrist for target elbow angle with wrist below shoulder (prereq)
      const ex = 0.72;
      const ey = sy + 0.1;
      setBilateral(pts, 7, 8, ex, ey);
      const [wx, wy] = pointFromAngle(0.75, sy, ex, ey, 0.1, elbowDeg, 1);
      setBilateral(pts, 9, 10, wx, Math.max(sy + 0.05, wy));
      return pts;
    };

    let nowMs = 1000;
    // Establish rest baseline
    for (let i = 0; i < 5; i++) {
      nowMs += 50;
      session.processFrame(makeHorizontalPushUp(165, 0), nowMs, "side");
    }
    // Bend elbow to 80 deg WITHOUT dropping shoulder (shoulderDropY = 0)
    for (let i = 1; i <= 8; i++) {
      nowMs += 50;
      const deg = 165 - (i / 8) * (165 - 80);
      session.processFrame(makeHorizontalPushUp(deg, 0), nowMs, "side");
    }
    let travelBlocked = false;
    for (let i = 7; i >= 0; i--) {
      nowMs += 50;
      const deg = 165 - (i / 8) * (165 - 80);
      const snap = session.processFrame(makeHorizontalPushUp(deg, 0), nowMs, "side");
      if (snap.detectedErrors.includes("ERR_INSUFFICIENT_BODY_DROP")) {
        travelBlocked = true;
      }
    }
    expect(travelBlocked).toBe(true);
    expect(session.getConfirmedValue()).toBe(0);
  });

  it("preserves isotropic coordinates and boostLiveConfidence in keypointsToSkeletonPoints", () => {
    const rawKeypoints = Array.from({ length: 17 }, (_, idx) => ({
      score: idx % 2 === 0 ? 0.95 : 0.42,
      x: 320,
      y: 240,
    }));
    rawKeypoints[9] = { score: 0.45, x: 280, y: 200 };

    const boosted = keypointsToSkeletonPoints(rawKeypoints, 640, 480, true);
    expect(boosted[5]?.visibility).toBeCloseTo(0.52, 2);
    expect(boosted[6]?.visibility).toBeCloseTo(0.95, 2);
    expect(boosted[9]?.visibility).toBeCloseTo(0.52, 2);
    // Isotropic scale = max(640, 480) = 640
    expect(boosted[5]?.x).toBeCloseTo(320 / 640, 4);
    expect(boosted[5]?.y).toBeCloseTo(240 / 640, 4);

    // Evaluates cleanly with evaluateMotionRule
    const squatRule = loadRuleAndDialogue("squat", "en");
    const evalRes = evaluateMotionRule(boosted, squatRule, { cameraAngle: "side", lang: "en" });
    expect(evalRes.hasCalculatedAngle).toBeDefined();
  });

  it("matches horizontal floor posture in isPoseMatchingStencil when given a backend UUID and exerciseName/rulesUrl", () => {
    const floorPose = {
      keypoints: Array.from({ length: 17 }, () => ({ score: 0.9, x: 320, y: 320 })),
      score: 0.9,
      sourceHeight: 480,
      sourceWidth: 640,
    };
    floorPose.keypoints[5] = { score: 0.95, x: 160, y: 310 };
    floorPose.keypoints[6] = { score: 0.95, x: 160, y: 310 };
    floorPose.keypoints[11] = { score: 0.95, x: 360, y: 325 };
    floorPose.keypoints[12] = { score: 0.95, x: 360, y: 325 };
    floorPose.keypoints[15] = { score: 0.95, x: 520, y: 335 };
    floorPose.keypoints[16] = { score: 0.95, x: 520, y: 335 };

    expect(
      isPoseMatchingStencil(
        "d290f1ee-6c54-4b01-90e6-d701748f0851",
        floorPose,
        "Forearm Plank",
        "/models/rules/plank_rule.json",
      ),
    ).toBe(true);
  });

  it("ignores 1-, 2-, and 3-frame REST->ACTIVE->REST jitter spikes without counting false reps", () => {
    const squatRule = loadRuleAndDialogue("squat", "vi");

    const makeSquatPose = (kneeDeg: number) => {
      const pts = makeBaseSkeleton(false);
      const ax = 0.5;
      const ay = 0.9;
      const kx = 0.52;
      const ky = 0.72;
      setBilateral(pts, 15, 16, ax, ay);
      setBilateral(pts, 13, 14, kx, ky);
      const [hx, hy] = pointFromAngle(ax, ay, kx, ky, 0.2, kneeDeg, -1);
      setBilateral(pts, 11, 12, hx, hy);
      setBilateral(pts, 5, 6, hx, hy - 0.26);
      return pts;
    };

    const standing = makeSquatPose(172);
    const deepSquat = makeSquatPose(85);

    for (const jitterFrames of [1, 2, 3]) {
      const session = new EdgeRefereeSession(squatRule, {
        cameraAngle: "side",
        lang: "vi",
        style: "normal",
      });
      let nowMs = 1000;
      for (let i = 0; i < 3; i += 1) {
        nowMs += 50;
        session.processFrame(standing, nowMs, "side");
      }
      for (let j = 0; j < jitterFrames; j += 1) {
        nowMs += 33;
        session.processFrame(deepSquat, nowMs, "side");
      }
      nowMs += 33;
      const backToRest = session.processFrame(standing, nowMs, "side");
      expect(backToRest.repCompleted).toBeNull();
      expect(session.confirmedValue).toBe(0);
    }
  });
});
