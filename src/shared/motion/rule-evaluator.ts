// 100% formula-driven biomechanical rule evaluator matching DATN(AI)/exercise_evaluator.py

import { computeFacingDir, evaluateFormula, type FormulaContext } from "./formula-engine";
import {
  type ChallengeType,
  type ExerciseMotionRule,
  type PhaseThresholds,
  hasThresholdCondition,
  matchesThresholdCondition,
  resolveDialogue,
} from "./rule-parser";
import type { AppLocale, CoachingStyle, CueSeverity } from "./types";

export interface SkeletonPoint {
  index: number;
  x: number;
  y: number;
  z?: number;
  visibility: number;
}

export interface EvaluatedViolation {
  code: string;
  metric: string;
  description: string;
  severity: CueSeverity;
  status: "Warning" | "Danger";
  value: number;
  audioCue: string;
}

export interface EvaluationOptions {
  cameraAngle?: string;
  lang?: AppLocale;
  style?: CoachingStyle;
  baselinesY?: Record<number, number>;
  activePhaseOverride?: string;
}

export interface EvaluationResult {
  passed: boolean;
  formScore: number | null;
  overallStatus: "Correct" | "Warning" | "Danger" | "Unknown";
  detectedErrors: string[];
  violations: EvaluatedViolation[];
  audioCue: string;
  calculatedAngle: number;
  hasCalculatedAngle: boolean;
  activePhaseName: string;
  detectedView: "front" | "side";
  prereqsPassed: boolean;
  metricValues: Record<string, number>;
}

export function resolvePhaseName(
  th: PhaseThresholds,
  value: number,
  challengeType: ChallengeType,
): string {
  if (challengeType === "DURATION") {
    if (hasThresholdCondition(th.active) && matchesThresholdCondition(th.active, value)) {
      return "active";
    }
    if (hasThresholdCondition(th.rest) && matchesThresholdCondition(th.rest, value)) {
      return "rest";
    }
    if (hasThresholdCondition(th.idle) && matchesThresholdCondition(th.idle, value)) {
      return "rest";
    }
    return "transition";
  }
  if (hasThresholdCondition(th.active) && matchesThresholdCondition(th.active, value)) {
    return "active";
  }
  if (hasThresholdCondition(th.rest) && matchesThresholdCondition(th.rest, value)) {
    return "rest";
  }
  if (hasThresholdCondition(th.transition) && matchesThresholdCondition(th.transition, value)) {
    return "transition";
  }
  return "transition";
}

export function matchesPhase(applyInPhases: string[], activePhase: string): boolean {
  if (applyInPhases.length === 0 || activePhase === "") {
    return true;
  }
  return applyInPhases.some((ph) => {
    const p = ph.trim().toLowerCase();
    return (
      p === "all" ||
      p === "any" ||
      p === activePhase ||
      (p === "always" && activePhase !== "idle" && activePhase !== "rest")
    );
  });
}

export function inferCameraView(
  landmarkMap: Map<number, SkeletonPoint>,
  torsoLen = 0,
  minConfidence = 0.25,
): "front" | "side" {
  const sL = landmarkMap.get(5);
  const sR = landmarkMap.get(6);
  const hL = landmarkMap.get(11);
  const hR = landmarkMap.get(12);

  if (
    sL &&
    sR &&
    hL &&
    hR &&
    sL.visibility >= minConfidence &&
    sR.visibility >= minConfidence &&
    hL.visibility >= minConfidence &&
    hR.visibility >= minConfidence
  ) {
    const midShX = (sL.x + sR.x) * 0.5;
    const midShY = (sL.y + sR.y) * 0.5;
    const midHipX = (hL.x + hR.x) * 0.5;
    const midHipY = (hL.y + hR.y) * 0.5;
    const isNormalized =
      Math.max(Math.abs(sL.x), Math.abs(sL.y), Math.abs(hL.x), Math.abs(hL.y)) <= 2.0;
    const minTorso = isNormalized ? 1e-4 : 15.0;
    const calculatedTorso = Math.max(minTorso, Math.hypot(midShX - midHipX, midShY - midHipY));
    const effectiveTorso = torsoLen > 1e-6 ? torsoLen : calculatedTorso;

    const shRatio = Math.abs(sL.x - sR.x) / effectiveTorso;
    const hipRatio = Math.abs(hL.x - hR.x) / effectiveTorso;

    if (shRatio < 0.35 && hipRatio < 0.32) {
      return "side";
    }
    if (shRatio >= 0.35) {
      return "front";
    }
    return shRatio < hipRatio ? "side" : "front";
  }

  if (sL && sR && sL.visibility >= minConfidence && sR.visibility >= minConfidence) {
    const effectiveTorso = torsoLen > 1e-6 ? torsoLen : 1.0;
    return Math.abs(sL.x - sR.x) / effectiveTorso >= 0.35 ? "front" : "side";
  }

  return "side";
}

export function matchesView(criterionView: string, activeView: string): boolean {
  const cView = criterionView.trim().toLowerCase();
  const aView = activeView.trim().toLowerCase();
  if (cView === "" || cView === "all" || cView === "any" || aView === "") {
    return true;
  }
  return cView
    .split(",")
    .map((v) => v.trim())
    .includes(aView);
}

function toIndexedKeypoints(landmarks: SkeletonPoint[]): {
  kpts: SkeletonPoint[];
  map: Map<number, SkeletonPoint>;
} {
  const map = new Map<number, SkeletonPoint>();
  const kpts: SkeletonPoint[] = Array.from({ length: 17 }, (_, index) => ({
    index,
    visibility: 0,
    x: 0,
    y: 0,
    z: 0,
  }));
  for (const lm of landmarks) {
    map.set(lm.index, lm);
    if (lm.index >= 0 && lm.index < kpts.length) {
      kpts[lm.index] = lm;
    }
  }
  return { kpts, map };
}

export function evaluateMotionRule(
  landmarks: SkeletonPoint[],
  rule: ExerciseMotionRule | null,
  cameraAngleOrOptions: string | EvaluationOptions = "auto",
): EvaluationResult {
  const opts: EvaluationOptions =
    typeof cameraAngleOrOptions === "string"
      ? { cameraAngle: cameraAngleOrOptions }
      : cameraAngleOrOptions;
  const lang: AppLocale = opts.lang ?? "vi";
  const style: CoachingStyle = opts.style ?? "normal";

  if (!rule) {
    return {
      activePhaseName: "",
      audioCue:
        lang === "vi"
          ? "Bài tập chưa có quy tắc chấm form!"
          : "No form rule configured for this exercise.",
      calculatedAngle: 0,
      detectedErrors: ["ERR_RULE_NOT_CONFIGURED"],
      detectedView: "side",
      formScore: null,
      hasCalculatedAngle: false,
      metricValues: {},
      overallStatus: "Unknown",
      passed: false,
      prereqsPassed: false,
      violations: [],
    };
  }

  if (landmarks.length === 0) {
    return {
      activePhaseName: "",
      audioCue:
        lang === "vi"
          ? "Vui lòng đứng vào trong khung hình camera!"
          : "Please step into the camera frame!",
      calculatedAngle: 0,
      detectedErrors: ["ERR_NO_PERSON_DETECTED"],
      detectedView: "side",
      formScore: null,
      hasCalculatedAngle: false,
      metricValues: {},
      overallStatus: "Unknown",
      passed: false,
      prereqsPassed: false,
      violations: [],
    };
  }

  const { kpts, map: landmarkMap } = toIndexedKeypoints(landmarks);
  const confThres = rule.minConfidence > 0 ? rule.minConfidence : 0.25;

  const shConf = Math.max(kpts[5]?.visibility ?? 0, kpts[6]?.visibility ?? 0);
  const hpConf = Math.max(kpts[11]?.visibility ?? 0, kpts[12]?.visibility ?? 0);
  if (shConf < confThres || hpConf < confThres) {
    const cue =
      lang === "vi"
        ? "Thiếu khớp vai/hông! Vui lòng lùi ra xa để camera thấy toàn thân."
        : "Shoulders/hips not visible! Step back so your full body is in frame.";
    return {
      activePhaseName: "rest",
      audioCue: cue,
      calculatedAngle: 0,
      detectedErrors: ["ERR_LOW_KEYPOINT_VISIBILITY"],
      detectedView: "side",
      formScore: null,
      hasCalculatedAngle: false,
      metricValues: {},
      overallStatus: "Warning",
      passed: false,
      prereqsPassed: false,
      violations: [
        {
          audioCue: cue,
          code: "ERR_LOW_KEYPOINT_VISIBILITY",
          description: lang === "vi" ? "Nhận diện toàn thân" : "Full body visibility",
          metric: "ERR_LOW_KEYPOINT_VISIBILITY",
          severity: 1,
          status: "Warning",
          value: 0,
        },
      ],
    };
  }

  const rawView = (opts.cameraAngle || rule.recommendedCameraAngle || "auto").trim().toLowerCase();
  const detectedView: "front" | "side" =
    rawView === "front" || rawView === "side"
      ? rawView
      : inferCameraView(landmarkMap, 0, confThres);

  const ctx: FormulaContext = {
    baselinesY: opts.baselinesY ?? {},
    confThres,
    facingDir: computeFacingDir(kpts, confThres),
  };

  const detectedErrors: string[] = [];
  const violations: EvaluatedViolation[] = [];
  const metricValues: Record<string, number> = {};
  let worstSeverity = 0;
  let totalScore: number | null = 100;
  let primaryMetricVal: number | null = null;
  let activePhaseName = opts.activePhaseOverride ?? "rest";

  if (rule.phaseDetection) {
    const val = evaluateFormula(kpts, rule.phaseDetection.compute, ctx);
    if (val === null) {
      const cue =
        lang === "vi"
          ? "Thiếu các khớp chính để tính toán công thức! Hãy lùi ra xa hơn."
          : "Missing required keypoints to evaluate formula! Step further back.";
      return {
        activePhaseName: "rest",
        audioCue: cue,
        calculatedAngle: 0,
        detectedErrors: ["ERR_MISSING_LANDMARKS"],
        detectedView,
        formScore: null,
        hasCalculatedAngle: false,
        metricValues: {},
        overallStatus: "Warning",
        passed: false,
        prereqsPassed: false,
        violations: [
          {
            audioCue: cue,
            code: "ERR_MISSING_LANDMARKS",
            description: lang === "vi" ? "Độ rõ của khớp" : "Landmark visibility",
            metric: "ERR_MISSING_LANDMARKS",
            severity: 1,
            status: "Warning",
            value: 0,
          },
        ],
      };
    }
    primaryMetricVal = val;
    if (rule.phaseDetection.metric) {
      metricValues[rule.phaseDetection.metric] = val;
    }
    if (!opts.activePhaseOverride) {
      activePhaseName = resolvePhaseName(rule.phaseDetection.thresholds, val, rule.challengeType);
    }
  }

  // Evaluate prerequisites via 100% formula
  let prereqsPassed = true;
  for (const prereq of rule.prerequisites) {
    if (!matchesView(prereq.applyForView, detectedView)) {
      continue;
    }
    if (!matchesPhase(prereq.applyInPhases, activePhaseName)) {
      continue;
    }
    const val = evaluateFormula(kpts, prereq.compute, ctx);
    const passed = matchesThresholdCondition(prereq.compare, val);
    if (!passed) {
      prereqsPassed = false;
      const resolved = resolveDialogue(rule.voiceFeedbacks, prereq.errorCode, 2, style, lang);
      detectedErrors.push(prereq.errorCode);
      violations.push({
        audioCue: resolved.comment,
        code: prereq.errorCode,
        description: resolved.description,
        metric: prereq.errorCode,
        severity: 2,
        status: "Danger",
        value: val ?? 0,
      });
      worstSeverity = 2;
      totalScore = val === null || totalScore === null ? null : totalScore - 15;
    }
  }

  // Evaluate rules via 100% formula
  for (const criterion of rule.rules) {
    if (!matchesView(criterion.applyForView, detectedView)) {
      continue;
    }
    if (!matchesPhase(criterion.applyInPhases, activePhaseName)) {
      continue;
    }

    const val = evaluateFormula(kpts, criterion.compute, ctx);
    if (val === null) {
      totalScore = null;
      continue;
    }

    metricValues[criterion.name] = val;

    let severity = 0;
    let matchedErrorCode = "";
    for (const r of criterion.ranges) {
      if (r.min !== null && val < r.min) {
        continue;
      }
      if (r.max !== null && val > r.max) {
        continue;
      }
      severity = r.severity;
      matchedErrorCode = r.errorCode || (severity > 0 ? criterion.errorCode : "");
      break;
    }

    if (severity > 0 && matchedErrorCode) {
      const cueSeverity: CueSeverity = severity >= 2 ? 2 : 1;
      const resolved = resolveDialogue(
        rule.voiceFeedbacks,
        matchedErrorCode,
        cueSeverity,
        style,
        lang,
      );
      detectedErrors.push(matchedErrorCode);
      violations.push({
        audioCue: resolved.comment,
        code: matchedErrorCode,
        description: resolved.description,
        metric: criterion.name,
        severity: cueSeverity,
        status: resolved.status === "Danger" ? "Danger" : "Warning",
        value: Number(val.toFixed(2)),
      });
      if (cueSeverity > worstSeverity) {
        worstSeverity = cueSeverity;
      }
      if (totalScore !== null) {
        totalScore -= criterion.penaltyPerError > 0 ? criterion.penaltyPerError : 10.0;
      }
    }
  }

  const overallStatus: "Correct" | "Warning" | "Danger" =
    worstSeverity >= 2 ? "Danger" : worstSeverity === 1 ? "Warning" : "Correct";

  const worstViolation = violations.reduce<EvaluatedViolation | null>((worst, current) => {
    if (!worst || current.severity > worst.severity) {
      return current;
    }
    return worst;
  }, null);

  return {
    activePhaseName,
    audioCue: worstViolation?.audioCue ?? "",
    calculatedAngle: primaryMetricVal ?? 0,
    detectedErrors,
    detectedView,
    formScore:
      totalScore !== null && (primaryMetricVal !== null || Object.keys(metricValues).length > 0)
        ? Math.max(0, totalScore)
        : null,
    hasCalculatedAngle: primaryMetricVal !== null,
    metricValues,
    overallStatus,
    passed: detectedErrors.length === 0,
    prereqsPassed,
    violations,
  };
}
