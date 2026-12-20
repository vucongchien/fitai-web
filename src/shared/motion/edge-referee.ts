// Edge biomechanical referee with persistence filter, rest baselines, travel validation, and 3-phase FSM

import { readEdgeCheckpoint, type EdgeCheckpoint } from "./edge-checkpoint";
import { computeFacingDir, evaluateFormula } from "./formula-engine";
import { type EvaluatedViolation, type SkeletonPoint, evaluateMotionRule } from "./rule-evaluator";
import {
  type ExerciseMotionRule,
  hasThresholdCondition,
  matchesThresholdCondition,
  resolveDialogue,
  resolveDisplayName,
} from "./rule-parser";
import type { CoachingStyle, CueSeverity, RepLogEntry, AppLocale, SetTelemetry } from "./types";

export type RefereeRepPhase = "REST" | "TRANSITION" | "ACTIVE";

export interface EdgeRefereeOptions {
  cameraAngle?: string;
  lang?: AppLocale;
  style?: CoachingStyle;
}

export interface EdgeFormErrorEvent {
  code: string;
  metric: string;
  message: string;
  severity: CueSeverity;
  source: "referee-error" | "coach-cue";
}

export interface EdgeFrameUpdate {
  frameIndex: number;
  repCount: number;
  holdDurationSeconds: number;
  currentAngle: number;
  rom: number | null;
  startDeg: number;
  endDeg: number;
  metricName: string;
  repPhase: RefereeRepPhase;
  formScore: number | null;
  isValidForm: boolean;
  personDetected: boolean;
  detectedErrors: string[];
  audioCue: string;
  repCompleted: { count: number; romPercentage: number | null; counted: boolean } | null;
  newFormErrors: EdgeFormErrorEvent[];
}

export function resolvePhaseRomBounds(rule: ExerciseMotionRule): {
  startDeg: number;
  endDeg: number;
  metricName: string;
} {
  const pd = rule.phaseDetection;
  if (!pd || rule.challengeType === "DURATION") {
    return { endDeg: 0, metricName: pd?.metric || "none", startDeg: 0 };
  }
  const th = pd.thresholds;
  const restGt = th.rest?.gt ?? th.rest?.gte;
  const activeLte = th.active?.lte ?? th.active?.lt;
  if (restGt !== undefined && activeLte !== undefined) {
    return { endDeg: activeLte, metricName: pd.metric || "primary", startDeg: restGt };
  }
  const restLte = th.rest?.lte ?? th.rest?.lt;
  const activeGte = th.active?.gte ?? th.active?.gt;
  if (restLte === undefined || activeGte === undefined)
    return { endDeg: 0, startDeg: 0, metricName: pd.metric || "primary" };
  return { endDeg: activeGte, metricName: pd.metric || "primary", startDeg: restLte };
}

export function computeAngleRomPercent(angleDeg: number, startDeg: number, endDeg: number): number {
  const span = endDeg - startDeg;
  if (Math.abs(span) < 1e-6 || !Number.isFinite(angleDeg)) {
    return 0;
  }
  const travel = (angleDeg - startDeg) / span;
  return Math.min(100, Math.max(0, Math.round(travel * 85)));
}

export function keypointsToSkeletonPoints(
  keypoints: { x: number; y: number; score: number }[],
  sourceWidth = 1,
  sourceHeight = 1,
  boostLiveConfidence = false,
): SkeletonPoint[] {
  // Isotropic scaling preserves true 2D angles on non-square camera frames
  const scale = Math.max(1, sourceWidth, sourceHeight);
  return keypoints.map((k, index) => ({
    index,
    visibility: boostLiveConfidence && k.score > 0.4 && k.score < 0.52 ? 0.52 : k.score,
    x: k.x / scale,
    y: k.y / scale,
    z: 0,
  }));
}

const BASELINE_JOINT_PAIRS: readonly [number, number][] = [
  [5, 6],
  [9, 10],
  [11, 12],
  [13, 14],
  [15, 16],
];

export class EdgeRefereeSession {
  private readonly rule: ExerciseMotionRule;
  private cameraAngle: string;
  private lang: AppLocale;
  private style: CoachingStyle;
  private frameIndex = 0;
  private confirmedValue = 0;
  private elapsedDurationMs = 0;
  private lastTimestampMs: number | null = null;
  private scoreSum = 0;
  private scoreCount = 0;
  private currentAngle = 0;
  private personDetected = false;
  private isCompleted = false;
  private completionReason = "";

  private errorStreakFrames = new Map<string, number>();
  private errorStreakDurationMs = new Map<string, number>();
  private prevConfirmedErrors = new Set<string>();

  private accumulatedDurationMs = 0;
  private consecutiveViolationDurationMs = 0;

  private repPhase: RefereeRepPhase = "REST";
  private hasTransitionedIn = false;
  private hasReachedActive = false;
  private hasTransitionedOut = false;
  private phaseFrames = 0;
  private phaseDurationMs = 0;
  private lastDepthWarningMs = -10_000;

  private baselinesRest: Record<number, number> = {};
  private maxTravelInRep: Record<number, number> = {};

  private currentRepPeakRom: number | null = null;
  private currentRepPeakAngles: Record<string, number> = {};
  private pendingRepErrors = new Set<string>();
  private recordedReps: EdgeCheckpoint["reps"] = [];
  private totalErrorEvents = 0;

  constructor(rule: ExerciseMotionRule, cameraAngleOrOptions?: string | EdgeRefereeOptions) {
    this.rule = rule;
    const opts: EdgeRefereeOptions =
      typeof cameraAngleOrOptions === "string"
        ? { cameraAngle: cameraAngleOrOptions }
        : (cameraAngleOrOptions ?? {});
    this.cameraAngle = (opts.cameraAngle || rule.recommendedCameraAngle || "auto").toLowerCase();
    this.lang = opts.lang ?? "vi";
    this.style = opts.style ?? "normal";
  }

  getRule(): ExerciseMotionRule {
    return this.rule;
  }

  getDisplayName(): string {
    return resolveDisplayName(this.rule.dialogue, this.rule.exerciseId, this.lang);
  }

  setLang(lang: AppLocale): void {
    this.lang = lang;
  }

  setStyle(style: CoachingStyle): void {
    this.style = style;
  }

  getConfirmedValue(): number {
    return this.confirmedValue;
  }

  getAverageFormScore(): number | null {
    if (this.scoreCount === 0) {
      return null;
    }
    return Math.round(this.scoreSum / this.scoreCount);
  }

  checkpoint(): EdgeCheckpoint {
    return readEdgeCheckpoint(
      {
        version: 1,
        ruleKey: JSON.stringify(this.rule),
        value: this.confirmedValue,
        elapsedMs: this.elapsedDurationMs,
        holdMs: this.accumulatedDurationMs,
        scoreSum: this.scoreSum,
        scoreCount: this.scoreCount,
        frameIndex: this.frameIndex,
        errorCount: this.totalErrorEvents,
        completed: this.isCompleted,
        reason: this.completionReason,
        reps: this.rule.challengeType === "DURATION" ? [] : this.recordedReps,
      },
      JSON.stringify(this.rule),
      this.rule.challengeType === "DURATION",
      this.rule.timeCeilingMs,
    );
  }

  restoreCheckpoint(value: unknown) {
    const checkpoint = readEdgeCheckpoint(
      value,
      JSON.stringify(this.rule),
      this.rule.challengeType === "DURATION",
      this.rule.timeCeilingMs,
    );
    this.confirmedValue = checkpoint.value;
    this.elapsedDurationMs = checkpoint.elapsedMs;
    this.accumulatedDurationMs = checkpoint.holdMs;
    this.scoreSum = checkpoint.scoreSum;
    this.scoreCount = checkpoint.scoreCount;
    this.frameIndex = checkpoint.frameIndex;
    this.totalErrorEvents = checkpoint.errorCount;
    this.recordedReps = checkpoint.reps;
    this.isCompleted = checkpoint.completed;
    this.completionReason = checkpoint.reason;
    this.resetCaptureSegment();
  }

  resetCaptureSegment() {
    this.lastTimestampMs = null;
    this.currentAngle = 0;
    this.personDetected = false;
    this.lastDepthWarningMs = -10_000;
    this.repPhase = "REST";
    this.hasTransitionedIn = false;
    this.hasReachedActive = false;
    this.hasTransitionedOut = false;
    this.phaseFrames = 0;
    this.phaseDurationMs = 0;
    this.consecutiveViolationDurationMs = 0;
    this.currentRepPeakRom = null;
    this.currentRepPeakAngles = {};
    this.pendingRepErrors.clear();
    this.errorStreakFrames.clear();
    this.errorStreakDurationMs.clear();
    this.prevConfirmedErrors.clear();
  }

  recoveryFrame(): EdgeFrameUpdate {
    return {
      ...resolvePhaseRomBounds(this.rule),
      frameIndex: this.frameIndex,
      repCount: this.confirmedValue,
      holdDurationSeconds: this.rule.challengeType === "DURATION" ? this.confirmedValue : 0,
      currentAngle: 0,
      rom: null,
      repPhase: "REST",
      formScore: null,
      isValidForm: false,
      personDetected: false,
      detectedErrors: [],
      audioCue: "Calibrate before continuing.",
      repCompleted: null,
      newFormErrors: [],
    };
  }

  processKeypoints(
    keypoints: { x: number; y: number; score: number }[],
    timestampMs?: number,
    cameraAngle?: string,
    sourceWidth = 1,
    sourceHeight = 1,
    boostLiveConfidence = false,
  ): EdgeFrameUpdate {
    const landmarks = keypointsToSkeletonPoints(
      keypoints,
      sourceWidth,
      sourceHeight,
      boostLiveConfidence,
    );
    return this.processFrame(landmarks, timestampMs, cameraAngle);
  }

  private updateRestBaselines(kpts: readonly SkeletonPoint[]): void {
    const confThres = this.rule.minConfidence > 0 ? this.rule.minConfidence : 0.25;
    for (const [idxL, idxR] of BASELINE_JOINT_PAIRS) {
      const pL = kpts[idxL];
      const pR = kpts[idxR];
      const cL = pL?.visibility ?? 0;
      const cR = pR?.visibility ?? 0;
      let yVal: number | null = null;
      if (pL && pR && cL >= confThres && cR >= confThres) {
        yVal = 0.5 * (pL.y + pR.y);
      } else if (pL && cL >= confThres) {
        yVal = pL.y;
      } else if (pR && cR >= confThres) {
        yVal = pR.y;
      }
      if (yVal === null) {
        continue;
      }
      for (const j of [idxL, idxR]) {
        const prev = this.baselinesRest[j];
        this.baselinesRest[j] = prev === undefined ? yVal : 0.9 * prev + 0.1 * yVal;
      }
    }
  }

  private trackMovementTravel(kpts: readonly SkeletonPoint[]): void {
    const travelReq = this.rule.requiredRepTravel;
    if (!travelReq) {
      return;
    }
    const confThres = this.rule.minConfidence > 0 ? this.rule.minConfidence : 0.25;
    const val = evaluateFormula(kpts, travelReq.compute, {
      baselinesY: this.baselinesRest,
      confThres,
      facingDir: computeFacingDir(kpts, confThres),
    });
    if (val === null) {
      return;
    }
    const jIdx = typeof travelReq.compute.joint === "number" ? travelReq.compute.joint : 11;
    const prev = this.maxTravelInRep[jIdx];
    if (prev === undefined || val > prev) {
      this.maxTravelInRep[jIdx] = val;
    }
  }

  processFrame(
    landmarks: SkeletonPoint[],
    timestampMs?: number,
    cameraAngle?: string,
  ): EdgeFrameUpdate {
    this.frameIndex += 1;
    if (cameraAngle) {
      this.cameraAngle = cameraAngle.trim().toLowerCase();
    }

    const deltaMs = this.resolveDeltaMs(timestampMs);
    this.elapsedDurationMs += deltaMs;

    if (landmarks.length >= 17) {
      if (this.repPhase === "REST") {
        this.updateRestBaselines(landmarks);
      } else {
        this.trackMovementTravel(landmarks);
      }
    }

    const rawResult = evaluateMotionRule(landmarks, this.rule, {
      baselinesY: this.baselinesRest,
      cameraAngle: this.cameraAngle,
      lang: this.lang,
      style: this.style,
    });
    const isNoPerson =
      rawResult.detectedErrors.length === 1 &&
      rawResult.detectedErrors[0] === "ERR_NO_PERSON_DETECTED";
    this.personDetected = !isNoPerson;

    const hasAngle = rawResult.hasCalculatedAngle;
    if (hasAngle) {
      this.currentAngle = rawResult.calculatedAngle;
    }

    const { persistedErrors, persistedViolations, filteredScore, filteredCue } =
      this.applyPersistenceFilter(rawResult, deltaMs, isNoPerson);

    if (filteredScore !== null && Number.isFinite(filteredScore)) {
      this.scoreSum += filteredScore;
      this.scoreCount += 1;
    }

    const newFormErrors: EdgeFormErrorEvent[] = [];
    for (const v of persistedViolations) {
      if (!this.pendingRepErrors.has(v.code)) {
        this.pendingRepErrors.add(v.code);
        this.totalErrorEvents += 1;
      }
      if (!this.prevConfirmedErrors.has(v.code)) {
        newFormErrors.push({
          code: v.code,
          message: v.audioCue || v.code,
          metric: v.metric,
          severity: v.severity,
          source: "referee-error",
        });
      }
    }
    this.prevConfirmedErrors = new Set(persistedErrors);

    const { startDeg, endDeg, metricName } = resolvePhaseRomBounds(this.rule);
    const rom =
      this.rule.challengeType === "DURATION" || !hasAngle || startDeg === endDeg
        ? null
        : computeAngleRomPercent(this.currentAngle, startDeg, endDeg);

    const prereqCodes = new Set(this.rule.prerequisites.map((p) => p.errorCode));
    const persistedPrereqsPassed =
      prereqCodes.size === 0 || !persistedErrors.some((code) => prereqCodes.has(code));

    let repCompleted: { count: number; romPercentage: number | null; counted: boolean } | null =
      null;
    if (!this.isCompleted) {
      if (this.rule.challengeType === "DURATION") {
        repCompleted = this.processDurationFrame(
          persistedErrors.length === 0 && !isNoPerson && rawResult.prereqsPassed,
          this.currentAngle,
          hasAngle,
          rawResult.prereqsPassed,
          deltaMs,
        );
      } else {
        const repOut = this.processRepFrame(
          this.currentAngle,
          hasAngle,
          rom,
          rawResult.metricValues,
          rawResult.prereqsPassed,
          persistedPrereqsPassed,
          deltaMs,
        );
        repCompleted = repOut.repCompleted;
        if (repOut.repError) {
          newFormErrors.push(repOut.repError);
          if (!persistedErrors.includes(repOut.repError.code)) {
            persistedErrors.push(repOut.repError.code);
          }
        }
      }
    }

    if (this.elapsedDurationMs >= this.rule.timeCeilingMs) {
      this.elapsedDurationMs = this.rule.timeCeilingMs;
      this.isCompleted = true;
      if (!this.completionReason) {
        this.completionReason = "TIMEOUT";
      }
    }

    return {
      audioCue: filteredCue,
      currentAngle: this.currentAngle,
      detectedErrors: persistedErrors,
      endDeg,
      formScore: filteredScore,
      frameIndex: this.frameIndex,
      holdDurationSeconds:
        this.rule.challengeType === "DURATION" ? Math.floor(this.accumulatedDurationMs / 1000) : 0,
      isValidForm: persistedErrors.length === 0 && filteredScore !== null,
      metricName,
      newFormErrors,
      personDetected: this.personDetected,
      repCompleted,
      repCount: this.confirmedValue,
      repPhase: this.repPhase,
      rom,
      startDeg,
    };
  }

  private resolveDeltaMs(timestampMs?: number): number {
    const defaultDeltaMs = 50;
    let delta = defaultDeltaMs;
    if (timestampMs !== undefined && Number.isFinite(timestampMs)) {
      if (this.lastTimestampMs !== null && timestampMs > this.lastTimestampMs) {
        delta = timestampMs - this.lastTimestampMs;
      }
      this.lastTimestampMs = timestampMs;
    } else if (this.lastTimestampMs !== null) {
      this.lastTimestampMs += defaultDeltaMs;
    } else {
      this.lastTimestampMs = 0;
    }
    return Math.min(500, Math.max(1, delta));
  }

  private applyPersistenceFilter(
    rawResult: ReturnType<typeof evaluateMotionRule>,
    deltaMs: number,
    isNoPerson: boolean,
  ): {
    persistedErrors: string[];
    persistedViolations: EvaluatedViolation[];
    filteredScore: number | null;
    filteredCue: string;
  } {
    if (isNoPerson) {
      return {
        filteredCue: rawResult.audioCue,
        filteredScore: rawResult.formScore,
        persistedErrors: rawResult.detectedErrors,
        persistedViolations: rawResult.violations,
      };
    }

    if (rawResult.detectedErrors.length === 0) {
      this.errorStreakFrames.clear();
      this.errorStreakDurationMs.clear();
      return {
        filteredCue: "",
        filteredScore: rawResult.formScore,
        persistedErrors: [],
        persistedViolations: [],
      };
    }

    const activeCodes = new Set<string>();
    const persistedErrors: string[] = [];
    const persistedViolations: EvaluatedViolation[] = [];

    for (let i = 0; i < rawResult.detectedErrors.length; i++) {
      const code = rawResult.detectedErrors[i]!;
      const violation = rawResult.violations[i];
      activeCodes.add(code);
      const nextFrames = (this.errorStreakFrames.get(code) ?? 0) + 1;
      const nextDuration = (this.errorStreakDurationMs.get(code) ?? 0) + deltaMs;
      this.errorStreakFrames.set(code, nextFrames);
      this.errorStreakDurationMs.set(code, nextDuration);

      if (nextFrames >= 3 || nextDuration >= 150) {
        persistedErrors.push(code);
        if (violation) {
          persistedViolations.push(violation);
        }
      }
    }

    for (const key of Array.from(this.errorStreakFrames.keys())) {
      if (!activeCodes.has(key)) {
        this.errorStreakFrames.delete(key);
        this.errorStreakDurationMs.delete(key);
      }
    }

    if (persistedErrors.length === 0) {
      return {
        filteredCue: "",
        filteredScore: rawResult.formScore === null ? null : 100,
        persistedErrors: [],
        persistedViolations: [],
      };
    }

    const cue = persistedViolations[0]?.audioCue || rawResult.audioCue;
    return {
      filteredCue: cue,
      filteredScore: rawResult.formScore,
      persistedErrors,
      persistedViolations,
    };
  }

  private processDurationFrame(
    passed: boolean,
    angle: number,
    hasAngle: boolean,
    prereqsPassed: boolean,
    deltaMs: number,
  ): { count: number; romPercentage: number | null; counted: boolean } | null {
    if (this.rule.phaseDetection && hasAngle) {
      const th = this.rule.phaseDetection.thresholds;
      const isActive =
        hasThresholdCondition(th.active) &&
        matchesThresholdCondition(th.active, angle) &&
        prereqsPassed;
      const isRest =
        (hasThresholdCondition(th.rest) && matchesThresholdCondition(th.rest, angle)) ||
        (hasThresholdCondition(th.idle) && matchesThresholdCondition(th.idle, angle));

      if (isActive) {
        this.repPhase = "ACTIVE";
      } else if (isRest) {
        this.repPhase = "REST";
        return null;
      } else {
        this.repPhase = "TRANSITION";
        return null;
      }
    } else if (!hasAngle) {
      this.repPhase = "REST";
      return null;
    }

    if (passed) {
      this.accumulatedDurationMs += deltaMs;
      if (this.accumulatedDurationMs >= this.rule.timeCeilingMs) {
        this.accumulatedDurationMs = this.rule.timeCeilingMs;
        this.isCompleted = true;
        this.completionReason = "TIMEOUT";
      }
      this.consecutiveViolationDurationMs = 0;
      const nextSec = Math.floor(this.accumulatedDurationMs / 1000);
      if (nextSec > this.confirmedValue) {
        this.pendingRepErrors.clear();
        this.confirmedValue = nextSec;
        return { count: nextSec, counted: true, romPercentage: null };
      }
      return null;
    }

    this.consecutiveViolationDurationMs += deltaMs;
    return null;
  }

  private checkRequiredRepTravel(): { passed: boolean; error: EdgeFormErrorEvent | null } {
    const travelReq = this.rule.requiredRepTravel;
    if (!travelReq) {
      return { error: null, passed: true };
    }
    const jIdx = typeof travelReq.compute.joint === "number" ? travelReq.compute.joint : 11;
    const actualTravel = this.maxTravelInRep[jIdx] ?? 0;
    if (matchesThresholdCondition(travelReq.compare, actualTravel)) {
      return { error: null, passed: true };
    }
    const resolved = resolveDialogue(
      this.rule.voiceFeedbacks,
      travelReq.errorCode,
      2,
      this.style,
      this.lang,
    );
    return {
      error: {
        code: travelReq.errorCode,
        message: resolved.comment,
        metric: travelReq.errorCode,
        severity: 2,
        source: "referee-error",
      },
      passed: false,
    };
  }

  private processRepFrame(
    angle: number,
    hasAngle: boolean,
    rom: number | null,
    metricValues: Record<string, number>,
    prereqsPassed: boolean,
    persistedPrereqsPassed: boolean,
    deltaMs: number,
  ): {
    repCompleted: { count: number; romPercentage: number | null; counted: boolean } | null;
    repError: EdgeFormErrorEvent | null;
  } {
    if (!hasAngle || !this.rule.phaseDetection) {
      return { repCompleted: null, repError: null };
    }

    const th = this.rule.phaseDetection.thresholds;
    const isRest = matchesThresholdCondition(th.rest, angle);
    const isActive = matchesThresholdCondition(th.active, angle) && !isRest && prereqsPassed;
    const isTransition = hasThresholdCondition(th.transition)
      ? matchesThresholdCondition(th.transition, angle) && !isRest && !isActive
      : !isRest && !isActive;

    const recordPeak = () => {
      if (rom !== null && (this.currentRepPeakRom === null || rom >= this.currentRepPeakRom)) {
        this.currentRepPeakRom = rom;
        const snapshot: Record<string, number> = { primary: Math.round(angle) };
        for (const [k, v] of Object.entries(metricValues)) {
          snapshot[k] = Math.round(v * 100) / 100;
        }
        this.currentRepPeakAngles = snapshot;
      }
    };

    const completeRep = (): {
      repCompleted: { count: number; romPercentage: number | null; counted: boolean } | null;
      travelError: EdgeFormErrorEvent | null;
    } => {
      const travelCheck = this.checkRequiredRepTravel();
      if (!travelCheck.passed) {
        this.pendingRepErrors.clear();
        return { repCompleted: null, travelError: travelCheck.error };
      }
      if (!persistedPrereqsPassed) {
        this.pendingRepErrors.clear();
        const prereqCode = this.rule.prerequisites[0]?.errorCode || "ERR_PREREQ_VIOLATION";
        const resolved = resolveDialogue(
          this.rule.voiceFeedbacks,
          prereqCode,
          2,
          this.style,
          this.lang,
        );
        const fallbackMsg =
          this.lang === "vi"
            ? "Tư thế chuẩn bị chưa đúng, rep chưa được tính!"
            : "Starting posture check failed — rep not counted!";
        return {
          repCompleted: null,
          travelError: {
            code: prereqCode,
            message: resolved.comment !== prereqCode ? resolved.comment : fallbackMsg,
            metric: prereqCode,
            severity: 2,
            source: "referee-error",
          },
        };
      }

      this.confirmedValue += 1;
      const romPercentage = this.currentRepPeakRom;
      this.recordedReps.push({
        errorCodes: Array.from(this.pendingRepErrors),
        jointAngles:
          Object.keys(this.currentRepPeakAngles).length > 0
            ? { ...this.currentRepPeakAngles }
            : { primary: Math.round(angle) },
        repNumber: this.confirmedValue,
        romPercentage,
      });
      this.pendingRepErrors.clear();
      return {
        repCompleted: { count: this.confirmedValue, counted: true, romPercentage },
        travelError: null,
      };
    };

    const resetCycle = () => {
      this.repPhase = "REST";
      this.hasTransitionedIn = false;
      this.hasReachedActive = false;
      this.hasTransitionedOut = false;
      this.phaseFrames = 0;
      this.phaseDurationMs = 0;
      this.currentRepPeakRom = null;
      this.currentRepPeakAngles = {};
      this.maxTravelInRep = {};
    };

    switch (this.repPhase) {
      case "REST": {
        if (isTransition) {
          this.repPhase = "TRANSITION";
          this.hasTransitionedIn = true;
          this.hasReachedActive = false;
          this.hasTransitionedOut = false;
          this.phaseFrames = 1;
          this.phaseDurationMs = deltaMs;
          this.currentRepPeakRom = null;
          this.currentRepPeakAngles = {};
          recordPeak();
        } else if (isActive) {
          this.repPhase = "ACTIVE";
          // Do not mark hasReachedActive on a single direct REST->ACTIVE frame to suppress jitter
          this.hasTransitionedIn = false;
          this.hasReachedActive = false;
          this.hasTransitionedOut = false;
          this.phaseFrames = 1;
          this.phaseDurationMs = deltaMs;
          this.currentRepPeakRom = null;
          this.currentRepPeakAngles = {};
          recordPeak();
        }
        return { repCompleted: null, repError: null };
      }

      case "TRANSITION": {
        this.phaseFrames += 1;
        this.phaseDurationMs += deltaMs;
        recordPeak();

        if (isActive) {
          if (this.hasTransitionedIn) {
            this.hasReachedActive = true;
          }
          this.repPhase = "ACTIVE";
          return { repCompleted: null, repError: null };
        }

        if (isRest) {
          let repCompleted: {
            count: number;
            romPercentage: number | null;
            counted: boolean;
          } | null = null;
          let repError: EdgeFormErrorEvent | null = null;

          if (this.hasTransitionedIn && this.hasReachedActive && this.hasTransitionedOut) {
            const out = completeRep();
            repCompleted = out.repCompleted;
            repError = out.travelError;
          } else if (
            this.hasTransitionedIn &&
            !this.hasReachedActive &&
            this.phaseFrames >= 3 &&
            this.elapsedDurationMs - this.lastDepthWarningMs > 2500
          ) {
            this.lastDepthWarningMs = this.elapsedDurationMs;
            const resolved = resolveDialogue(
              this.rule.voiceFeedbacks,
              "ERR_INCORRECT_DEPTH",
              1,
              this.style,
              this.lang,
            );
            const fallbackMsg =
              this.lang === "vi"
                ? "Chưa đủ biên độ, hãy thực hiện hết tầm động tác!"
                : "Incomplete range of motion — go deeper!";
            repError = {
              code: "ERR_INCORRECT_DEPTH",
              message: resolved.comment !== "ERR_INCORRECT_DEPTH" ? resolved.comment : fallbackMsg,
              metric: "depth",
              severity: 1,
              source: "referee-error",
            };
          }

          resetCycle();
          return { repCompleted, repError };
        }

        if (isTransition && this.hasReachedActive) {
          this.hasTransitionedOut = true;
        }
        return { repCompleted: null, repError: null };
      }

      case "ACTIVE": {
        this.phaseFrames += 1;
        this.phaseDurationMs += deltaMs;
        recordPeak();

        if (isTransition) {
          if (this.hasReachedActive) {
            this.hasTransitionedOut = true;
          }
          this.repPhase = "TRANSITION";
          return { repCompleted: null, repError: null };
        }

        if (isRest) {
          let repCompleted: {
            count: number;
            romPercentage: number | null;
            counted: boolean;
          } | null = null;
          let repError: EdgeFormErrorEvent | null = null;
          if (
            this.hasTransitionedIn &&
            this.hasReachedActive &&
            this.phaseFrames >= 3 &&
            this.phaseDurationMs >= 200
          ) {
            const out = completeRep();
            repCompleted = out.repCompleted;
            repError = out.travelError;
          }
          resetCycle();
          return { repCompleted, repError };
        }

        if (
          isActive &&
          !this.hasReachedActive &&
          this.phaseFrames >= 6 &&
          this.phaseDurationMs >= 300
        ) {
          this.hasTransitionedIn = true;
          this.hasReachedActive = true;
        }
        return { repCompleted: null, repError: null };
      }
    }
  }

  buildSetTelemetry(validFrameRatio: number): SetTelemetry {
    const countedReps = this.confirmedValue;
    const elapsedSec = Math.max(0.1, this.elapsedDurationMs / 1000);
    const reps = this.recordedReps.filter((rep): rep is RepLogEntry => rep.romPercentage !== null);
    const averageRom =
      reps.length > 0
        ? Math.round(reps.reduce((sum, r) => sum + r.romPercentage, 0) / reps.length)
        : null;
    return {
      averageRom,
      countedReps,
      errorCount: this.totalErrorEvents,
      formScore: this.getAverageFormScore(),
      reps,
      secondsPerRep: countedReps > 0 ? Number((elapsedSec / countedReps).toFixed(2)) : 0,
      validFrameRatio,
    };
  }
}
