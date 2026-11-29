// Biomechanical exercise rule engine & pose evaluator ported from exercise_evaluator.py

export interface Keypoint2D {
  x: number;
  y: number;
  score?: number;
}

export function dist2D(p1: { x: number; y: number }, p2: { x: number; y: number }): number {
  return Math.hypot(p1.x - p2.x, p1.y - p2.y);
}

export function calculateAngle2D(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
): number {
  const v1x = p1.x - p2.x;
  const v1y = p1.y - p2.y;
  const v2x = p3.x - p2.x;
  const v2y = p3.y - p2.y;

  const norm1 = Math.hypot(v1x, v1y);
  const norm2 = Math.hypot(v2x, v2y);

  if (norm1 < 1e-6 || norm2 < 1e-6) {
    return 180.0;
  }

  const dot = v1x * v2x + v1y * v2y;
  const cosAngle = Math.min(1.0, Math.max(-1.0, dot / (norm1 * norm2)));
  return (Math.acos(cosAngle) * 180.0) / Math.PI;
}

export function calculateVectorAngle2D(
  v1: { x: number; y: number },
  v2: { x: number; y: number },
): number {
  const norm1 = Math.hypot(v1.x, v1.y);
  const norm2 = Math.hypot(v2.x, v2.y);
  if (norm1 < 1e-6 || norm2 < 1e-6) {
    return 0.0;
  }
  const dot = v1.x * v2.x + v1.y * v2.y;
  const cosAngle = Math.min(1.0, Math.max(-1.0, dot / (norm1 * norm2)));
  return (Math.acos(cosAngle) * 180.0) / Math.PI;
}

export interface PhaseThreshold {
  gt?: number;
  gte?: number;
  lt?: number;
  lte?: number;
  comment?: string;
}

export interface RuleRange {
  min: number;
  max: number;
  severity: number; // 0 = Correct, 1 = Warning, 2 = Danger
  status: string;
  comment: string;
}

export interface RuleDefinition {
  metric: string;
  description: string;
  evaluation_type?: string;
  apply_in_phases?: string[];
  apply_for_view?: "front" | "side" | "all";
  ranges?: RuleRange[];
}

export interface ExerciseRuleConfig {
  display_name?: string;
  rep_type?: "counted" | "timed";
  notes?: string;
  recommended_camera_angle?: "front" | "side" | "auto";
  phase_detection?: {
    metric: string;
    thresholds?: {
      rest?: PhaseThreshold;
      transition?: PhaseThreshold;
      active?: PhaseThreshold;
    };
  };
  rules?: RuleDefinition[];
  audio_cooldown_seconds?: {
    warning?: number;
    danger?: number;
  };
}

export interface EvaluatedRuleResult {
  metric: string;
  description: string;
  severity: number;
  status: string;
  comment: string;
  value: number;
}

export interface CompletedRepInfo {
  count: number;
  isClean: boolean;
  faults: string[];
  romPercentage: number;
}

export interface ExerciseEvaluationResult {
  displayName: string;
  repType: "counted" | "timed";
  phase: "rest" | "transition" | "active";
  overallStatus: "Correct" | "Warning" | "Danger";
  metricName: string;
  metricValue: number;
  detectedView: "front" | "side";
  repCount: number;
  holdTime: number;
  isHoldingCorrect: boolean;
  activeRules: EvaluatedRuleResult[];
  newCompletedRep: CompletedRepInfo | null;
  formScore: number;
}

export class ExerciseEvaluator {
  private config: ExerciseRuleConfig;
  readonly displayName: string;
  readonly repType: "counted" | "timed";
  readonly phaseMetric: string;
  readonly kptConfThres: number;

  private currentPhase: "rest" | "transition" | "active" = "rest";
  private repCount = 0;
  private holdTime = 0.0;
  private isHoldingCorrect = false;
  private reachedActive = false;

  private currentMetricVal = 0.0;
  private currentView: "front" | "side" = "side";
  private overallStatus: "Correct" | "Warning" | "Danger" = "Correct";
  private repFaults: string[] = [];
  private repMetricBests: Record<string, EvaluatedRuleResult> = {};
  private armElevationRatio = 0;
  private hipElevationRatio = 0;
  private isElevated = false;

  constructor(config: ExerciseRuleConfig, kptConfThres = 0.25) {
    this.config = config;
    this.displayName = config.display_name || "Exercise";
    this.repType = config.rep_type || "counted";
    this.phaseMetric = config.phase_detection?.metric || "knee_angle";
    this.kptConfThres = kptConfThres;
  }

  reset(): void {
    this.currentPhase = "rest";
    this.repCount = 0;
    this.holdTime = 0.0;
    this.isHoldingCorrect = false;
    this.reachedActive = false;
    this.currentMetricVal = 0.0;
    this.overallStatus = "Correct";
    this.repFaults = [];
    this.repMetricBests = {};
    this.armElevationRatio = 0;
    this.hipElevationRatio = 0;
    this.isElevated = false;
  }

  private getKpt(kpts: Keypoint2D[], idx: number): { pt: { x: number; y: number }; conf: number } {
    if (idx >= kpts.length) {
      return { conf: 0, pt: { x: 0, y: 0 } };
    }
    const p = kpts[idx]!;
    return {
      conf: p.score ?? 1.0,
      pt: { x: p.x, y: p.y },
    };
  }

  detectView(kpts: Keypoint2D[]): "front" | "side" {
    const lSh = this.getKpt(kpts, 5).pt;
    const rSh = this.getKpt(kpts, 6).pt;
    const lHip = this.getKpt(kpts, 11).pt;
    const rHip = this.getKpt(kpts, 12).pt;

    const midSh = { x: (lSh.x + rSh.x) * 0.5, y: (lSh.y + rSh.y) * 0.5 };
    const midHip = { x: (lHip.x + rHip.x) * 0.5, y: (lHip.y + rHip.y) * 0.5 };
    const torsoLen = Math.max(10.0, dist2D(midSh, midHip));

    const shDx = Math.abs(lSh.x - rSh.x);
    const hipDx = Math.abs(lHip.x - rHip.x);

    const shRatio = shDx / torsoLen;
    const hipRatio = hipDx / torsoLen;

    if (shRatio < 0.35 && hipRatio < 0.32) {
      return "side";
    }
    if (shRatio >= 0.35) {
      return "front";
    }
    return shRatio < hipRatio ? "side" : "front";
  }

  private getLungeLeadLeg(kpts: Keypoint2D[]) {
    const nose = this.getKpt(kpts, 0).pt;
    const lSh = this.getKpt(kpts, 5).pt;
    const rSh = this.getKpt(kpts, 6).pt;
    const midSh = { x: (lSh.x + rSh.x) * 0.5, y: (lSh.y + rSh.y) * 0.5 };
    const facingRight = nose.x >= midSh.x;

    const lHip = this.getKpt(kpts, 11).pt;
    const rHip = this.getKpt(kpts, 12).pt;
    const lKn = this.getKpt(kpts, 13).pt;
    const rKn = this.getKpt(kpts, 14).pt;
    const lAk = this.getKpt(kpts, 15).pt;
    const rAk = this.getKpt(kpts, 16).pt;

    const isLeftLead = facingRight ? lAk.x > rAk.x : lAk.x < rAk.x;
    return isLeftLead
      ? { facingRight, leadAk: lAk, leadHip: lHip, leadKn: lKn }
      : { facingRight, leadAk: rAk, leadHip: rHip, leadKn: rKn };
  }

  computePrimaryMetric(kpts: Keypoint2D[]): number {
    const metricName = this.phaseMetric;

    // 1. KNEE_ANGLE (Squat, Wall Sit)
    if (metricName === "knee_angle" || metricName === "squat_knee_angle") {
      const { pt: lHip, conf: c1 } = this.getKpt(kpts, 11);
      const { pt: lKn, conf: c2 } = this.getKpt(kpts, 13);
      const { pt: lAk, conf: c3 } = this.getKpt(kpts, 15);
      const { pt: rHip, conf: c4 } = this.getKpt(kpts, 12);
      const { pt: rKn, conf: c5 } = this.getKpt(kpts, 14);
      const { pt: rAk, conf: c6 } = this.getKpt(kpts, 16);

      const confL = Math.min(c1, c2, c3);
      const confR = Math.min(c4, c5, c6);

      if (confL > confR && confL >= this.kptConfThres) {
        return calculateAngle2D(lHip, lKn, lAk);
      }
      if (confR >= this.kptConfThres) {
        return calculateAngle2D(rHip, rKn, rAk);
      }
      if (confL >= this.kptConfThres) {
        return calculateAngle2D(lHip, lKn, lAk);
      }
      return 180.0;
    }

    // 2. ELBOW_ANGLE (Push-up, Bicep Curl, Dips)
    if (metricName === "elbow_angle") {
      const { pt: lSh, conf: c1 } = this.getKpt(kpts, 5);
      const { pt: lEl, conf: c2 } = this.getKpt(kpts, 7);
      const { pt: lWr, conf: c3 } = this.getKpt(kpts, 9);
      const { pt: rSh, conf: c4 } = this.getKpt(kpts, 6);
      const { pt: rEl, conf: c5 } = this.getKpt(kpts, 8);
      const { pt: rWr, conf: c6 } = this.getKpt(kpts, 10);

      const confL = Math.min(c1, c2, c3);
      const confR = Math.min(c4, c5, c6);

      if (confL > confR && confL >= this.kptConfThres) {
        return calculateAngle2D(lSh, lEl, lWr);
      }
      if (confR >= this.kptConfThres) {
        return calculateAngle2D(rSh, rEl, rWr);
      }
      return 180.0;
    }

    // 3. LEAD_KNEE_ANGLE (Lunge)
    if (metricName === "lead_knee_angle") {
      const { leadAk, leadHip, leadKn } = this.getLungeLeadLeg(kpts);
      return calculateAngle2D(leadHip, leadKn, leadAk);
    }

    // 4. HIP_EXTENSION_ANGLE (Glute Bridge)
    if (metricName === "hip_extension_angle") {
      const { pt: lSh, conf: c1 } = this.getKpt(kpts, 5);
      const { pt: lHip, conf: c2 } = this.getKpt(kpts, 11);
      const { pt: lKn, conf: c3 } = this.getKpt(kpts, 13);
      const { pt: rSh, conf: c4 } = this.getKpt(kpts, 6);
      const { pt: rHip, conf: c5 } = this.getKpt(kpts, 12);
      const { pt: rKn, conf: c6 } = this.getKpt(kpts, 14);

      const confL = Math.min(c1, c2, c3);
      const confR = Math.min(c4, c5, c6);
      if (confL > confR && confL >= this.kptConfThres) {
        return calculateAngle2D(lSh, lHip, lKn);
      }
      if (confR >= this.kptConfThres) {
        return calculateAngle2D(rSh, rHip, rKn);
      }
      return 180.0;
    }

    // 5. TRUNK_INCLINE_ANGLE (Sit-up)
    if (metricName === "trunk_incline_angle") {
      const lSh = this.getKpt(kpts, 5).pt;
      const rSh = this.getKpt(kpts, 6).pt;
      const lHip = this.getKpt(kpts, 11).pt;
      const rHip = this.getKpt(kpts, 12).pt;

      const midSh = { x: (lSh.x + rSh.x) * 0.5, y: (lSh.y + rSh.y) * 0.5 };
      const midHip = { x: (lHip.x + rHip.x) * 0.5, y: (lHip.y + rHip.y) * 0.5 };
      const dy = midHip.y - midSh.y;
      const len = dist2D(midSh, midHip);
      if (len < 1e-4) return 0.0;
      const sinVal = Math.min(1.0, Math.max(0.0, Math.abs(dy) / len));
      return (Math.asin(sinVal) * 180.0) / Math.PI;
    }

    // 6. BODY_ALIGNMENT_ANGLE (Plank)
    if (metricName === "body_alignment_angle" || metricName === "lateral_body_line_angle") {
      const lSh = this.getKpt(kpts, 5).pt;
      const rSh = this.getKpt(kpts, 6).pt;
      const lEl = this.getKpt(kpts, 7).pt;
      const rEl = this.getKpt(kpts, 8).pt;
      const lWr = this.getKpt(kpts, 9).pt;
      const rWr = this.getKpt(kpts, 10).pt;
      const lHip = this.getKpt(kpts, 11).pt;
      const rHip = this.getKpt(kpts, 12).pt;
      const lKn = this.getKpt(kpts, 13).pt;
      const rKn = this.getKpt(kpts, 14).pt;
      const lAk = this.getKpt(kpts, 15).pt;
      const rAk = this.getKpt(kpts, 16).pt;

      const midSh = { x: (lSh.x + rSh.x) * 0.5, y: (lSh.y + rSh.y) * 0.5 };
      const midEl = { x: (lEl.x + rEl.x) * 0.5, y: (lEl.y + rEl.y) * 0.5 };
      const midWr = { x: (lWr.x + rWr.x) * 0.5, y: (lWr.y + rWr.y) * 0.5 };
      const midHip = { x: (lHip.x + rHip.x) * 0.5, y: (lHip.y + rHip.y) * 0.5 };
      const midKn = { x: (lKn.x + rKn.x) * 0.5, y: (lKn.y + rKn.y) * 0.5 };
      const midAk = { x: (lAk.x + rAk.x) * 0.5, y: (lAk.y + rAk.y) * 0.5 };

      const torsoLen = Math.max(10.0, dist2D(midSh, midHip));
      const supportY = Math.max(midEl.y, midWr.y);
      const armElev = supportY - midSh.y;
      const hipElev = supportY - midHip.y;

      this.armElevationRatio = armElev / torsoLen;
      this.hipElevationRatio = hipElev / torsoLen;
      this.isElevated = this.armElevationRatio >= 0.25 && this.hipElevationRatio >= 0.22;

      const cAnk = Math.min(this.getKpt(kpts, 15).conf, this.getKpt(kpts, 16).conf);
      const lowerRef = cAnk >= 0.4 && midAk.y >= midKn.y - 30.0 ? midAk : midKn;
      return calculateAngle2D(midSh, midHip, lowerRef);
    }

    return 180.0;
  }

  private matchesThreshold(val: number, th?: PhaseThreshold): boolean {
    if (!th) return false;
    if (th.gte !== undefined && val < th.gte) return false;
    if (th.gt !== undefined && val <= th.gt) return false;
    if (th.lte !== undefined && val > th.lte) return false;
    if (th.lt !== undefined && val >= th.lt) return false;
    return true;
  }

  evaluateFrame(
    keypoints: Keypoint2D[],
    deltaSeconds = 0.033,
  ): ExerciseEvaluationResult {
    this.currentView = this.detectView(keypoints);
    const metricVal = this.computePrimaryMetric(keypoints);
    this.currentMetricVal = metricVal;

    const thresholds = this.config.phase_detection?.thresholds;
    const restTh = thresholds?.rest;
    const activeTh = thresholds?.active;

    const isActive = this.matchesThreshold(metricVal, activeTh);
    const isRest = this.matchesThreshold(metricVal, restTh);

    let newCompletedRep: CompletedRepInfo | null = null;
    const oldPhase = this.currentPhase;
    let nextPhase = oldPhase;

    // 1. COUNTED EXERCISES
    if (this.repType === "counted") {
      if (oldPhase === "rest") {
        if (isActive) nextPhase = "active";
        else if (!isRest) nextPhase = "transition";
      } else if (oldPhase === "transition") {
        if (isActive) nextPhase = "active";
        else if (isRest) nextPhase = "rest";
      } else if (oldPhase === "active") {
        if (!isActive) nextPhase = "transition";
      }

      // Check rep completion: transition/active -> reachedActive -> isRest
      if (
        (oldPhase === "transition" || oldPhase === "active") &&
        isRest &&
        this.reachedActive
      ) {
        this.repCount += 1;
        const faults: string[] = [];
        for (const item of Object.values(this.repMetricBests)) {
          if (item.severity > 0) {
            faults.push(`[${item.status}] ${item.description}: ${item.comment}`);
          }
        }
        for (const f of this.repFaults) {
          if (!faults.includes(f)) faults.push(f);
        }

        const isClean = faults.length === 0;
        newCompletedRep = {
          count: this.repCount,
          faults,
          isClean,
          romPercentage: 100,
        };

        this.repFaults = [];
        this.repMetricBests = {};
        this.reachedActive = false;
        nextPhase = "rest";
      }

      if (nextPhase === "active") {
        this.reachedActive = true;
      }
    } else {
      // 2. TIMED EXERCISES
      let effectiveActive = isActive;
      if (this.phaseMetric.includes("alignment") && !this.isElevated) {
        effectiveActive = false;
      }

      if (effectiveActive) {
        nextPhase = "active";
        if (this.overallStatus !== "Danger") {
          this.holdTime += deltaSeconds;
          this.isHoldingCorrect = true;
        } else {
          this.isHoldingCorrect = false;
        }
      } else {
        this.isHoldingCorrect = false;
        nextPhase = isRest || !this.isElevated ? "rest" : "transition";
      }
    }

    this.currentPhase = nextPhase;

    // Evaluate rules
    const activeRules: EvaluatedRuleResult[] = [];
    let worstSeverity = 0;

    for (const rule of this.config.rules ?? []) {
      const applyPhases = rule.apply_in_phases ?? ["rest", "transition", "active"];
      const applyView = rule.apply_for_view ?? "all";

      if (!applyPhases.includes(this.currentPhase)) continue;
      if (applyView !== "all" && applyView !== this.currentView) continue;

      let val = this.currentMetricVal;
      // Calculate metric for specific rule if needed
      if (rule.metric === "torso_forward_lean" || rule.metric.includes("lean")) {
        const lSh = this.getKpt(keypoints, 5).pt;
        const rSh = this.getKpt(keypoints, 6).pt;
        const lHip = this.getKpt(keypoints, 11).pt;
        const rHip = this.getKpt(keypoints, 12).pt;
        const midSh = { x: (lSh.x + rSh.x) * 0.5, y: (lSh.y + rSh.y) * 0.5 };
        const midHip = { x: (lHip.x + rHip.x) * 0.5, y: (lHip.y + rHip.y) * 0.5 };
        const torsoVec = { x: midSh.x - midHip.x, y: midSh.y - midHip.y };
        val = calculateVectorAngle2D(torsoVec, { x: 0, y: -1 });
      }

      // Check ranges
      for (const r of rule.ranges ?? []) {
        if (val >= r.min && val <= r.max) {
          const res: EvaluatedRuleResult = {
            comment: r.comment,
            description: rule.description,
            metric: rule.metric,
            severity: r.severity,
            status: r.status,
            value: val,
          };
          activeRules.push(res);
          if (r.severity > worstSeverity) {
            worstSeverity = r.severity;
          }
          if (r.severity > 0) {
            const existing = this.repMetricBests[rule.metric];
            if (!existing || r.severity > existing.severity) {
              this.repMetricBests[rule.metric] = res;
            }
          }
          break;
        }
      }
    }

    this.overallStatus =
      worstSeverity === 2 ? "Danger" : worstSeverity === 1 ? "Warning" : "Correct";

    const formScore =
      worstSeverity === 2 ? 60 : worstSeverity === 1 ? 85 : 100;

    return {
      activeRules,
      displayName: this.displayName,
      detectedView: this.currentView,
      formScore,
      holdTime: Math.round(this.holdTime * 10) / 10,
      isHoldingCorrect: this.isHoldingCorrect,
      metricName: this.phaseMetric,
      metricValue: Math.round(this.currentMetricVal * 10) / 10,
      newCompletedRep,
      overallStatus: this.overallStatus,
      phase: this.currentPhase,
      repCount: this.repCount,
      repType: this.repType,
    };
  }
}
