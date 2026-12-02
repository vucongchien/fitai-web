import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { EdgeRefereeSession } from "@/features/workout/domain/edge-referee";
import {
  resolveCanonicalExerciseSlug,
  resolveDialogueAssetUrl,
  resolveRulesAssetUrl,
} from "@/features/workout/domain/motion-asset-url";
import { parseMotionRule } from "@/features/workout/domain/rule-parser";
import { resolveVoiceFeedbackCueText } from "@/features/workout/model/use-live-workout-effects";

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
  const targetAngle = baseAngle + dirSign * ((angleDeg * Math.PI) / 180);
  return [px + lenSeg * Math.cos(targetAngle), py + lenSeg * Math.sin(targetAngle)];
}

describe("Edge-First Personal Workout Session Lifecycle (v2 Formula Engine)", () => {
  it("completes full edge session for Squat: rule load -> standing -> deep squat with forward lean -> rep count -> bilingual cues", () => {
    const rulePath = path.resolve(process.cwd(), "public/models/rules/squat_rule.json");
    const dialoguePath = path.resolve(process.cwd(), "public/models/dialogue/squat_dialogue.json");
    const rawRule = JSON.parse(fs.readFileSync(rulePath, "utf-8"));
    const rawDialogue = JSON.parse(fs.readFileSync(dialoguePath, "utf-8"));

    const motionRule = parseMotionRule("squat", rawRule, rawDialogue, "side", "en");
    const session = new EdgeRefereeSession(motionRule, {
      cameraAngle: "side",
      lang: "en",
      style: "strict",
    });

    const buildSquatPose = (kneeAngleDeg: number, leanDeg: number) => {
      const pts = Array.from({ length: 17 }, () => ({
        score: 0.95,
        x: 0.5,
        y: 0.5,
      }));
      const ax = 0.5;
      const ay = 0.9;
      const kx = 0.52;
      const ky = 0.72;
      const [hx, hy] = pointFromAngle(ax, ay, kx, ky, 0.2, kneeAngleDeg, -1);
      const leanRad = (leanDeg * Math.PI) / 180;
      const sx = hx + 0.26 * Math.sin(leanRad);
      const sy = hy - 0.26 * Math.cos(leanRad);

      pts[5] = { score: 0.96, x: sx, y: sy };
      pts[6] = { score: 0.92, x: sx, y: sy };
      pts[11] = { score: 0.96, x: hx, y: hy };
      pts[12] = { score: 0.92, x: hx, y: hy };
      pts[13] = { score: 0.96, x: kx, y: ky };
      pts[14] = { score: 0.92, x: kx, y: ky };
      pts[15] = { score: 0.96, x: ax, y: ay };
      pts[16] = { score: 0.92, x: ax, y: ay };
      return pts;
    };

    let t = 1000;
    const stepFrame = (angle: number, lean = 5) => {
      t += 50;
      return session.processKeypoints(buildSquatPose(angle, lean), t, "side");
    };

    const startSnap = stepFrame(172, 5);
    expect(startSnap.repPhase).toBe("REST");
    expect(startSnap.repCount).toBe(0);

    // Descend with excessive forward torso lean (32° > 25° danger threshold while keeping standing prereq >= 45°)
    for (let i = 1; i <= 10; i++) {
      const angle = 172 - (i / 10) * (172 - 85);
      stepFrame(angle, 32);
    }

    const bottomSnap = stepFrame(85, 32);
    expect(bottomSnap.repPhase).toBe("ACTIVE");
    expect(bottomSnap.detectedErrors).toContain("ERR_TORSO_FORWARD_LEAN");
    expect(bottomSnap.audioCue).toContain("Chest up");

    const viCue = resolveVoiceFeedbackCueText(
      rawDialogue.voice_feedbacks,
      "ERR_TORSO_FORWARD_LEAN",
      2,
      "normal",
      "ERR_TORSO_FORWARD_LEAN",
      "torso_forward_lean",
      "vi",
    );
    expect(viCue).toContain("Thân trên đổ gập");

    // Ascend back to standing
    for (let i = 9; i >= 0; i--) {
      const angle = 172 - (i / 10) * (172 - 85);
      stepFrame(angle, 5);
    }

    expect(session.getConfirmedValue()).toBe(1);
    const summary = session.buildSetTelemetry(0.95);
    expect(summary.countedReps).toBe(1);
    expect(summary.reps).toHaveLength(1);
    expect(summary.reps[0]?.romPercentage).toBeGreaterThanOrEqual(70);
  });

  it("normalizes relative backend rules_url and dialogues_url to canonical public paths", () => {
    expect(resolveCanonicalExerciseSlug("barbell_squat")).toBe("squat");
    expect(resolveRulesAssetUrl("rules/squat_rule.json", "squat")).toBe(
      "/models/rules/squat_rule.json",
    );
    expect(resolveRulesAssetUrl("/models/rules/push_up.json", "push_up")).toBe(
      "/models/rules/push_up_rule.json",
    );
    expect(resolveDialogueAssetUrl("dialogues/plank_dialogue.json", "plank")).toBe(
      "/models/dialogue/plank_dialogue.json",
    );
  });
});
