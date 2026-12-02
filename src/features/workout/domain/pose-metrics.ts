import type { AppLocale, FormRule, RomRange } from "@/features/workout/model/live-session.types";

/** COCO-17 order, the layout mmpose / RTMPose models output (FR-CC-01). */
export const KEYPOINT_NAMES = [
  "nose",
  "left_eye",
  "right_eye",
  "left_ear",
  "right_ear",
  "left_shoulder",
  "right_shoulder",
  "left_elbow",
  "right_elbow",
  "left_wrist",
  "right_wrist",
  "left_hip",
  "right_hip",
  "left_knee",
  "right_knee",
  "left_ankle",
  "right_ankle",
] as const;

export type KeypointName = (typeof KEYPOINT_NAMES)[number];

/** Skeleton edges for the overlay. */
export const SKELETON_EDGES: [KeypointName, KeypointName][] = [
  ["left_shoulder", "right_shoulder"],
  ["left_shoulder", "left_elbow"],
  ["left_elbow", "left_wrist"],
  ["right_shoulder", "right_elbow"],
  ["right_elbow", "right_wrist"],
  ["left_shoulder", "left_hip"],
  ["right_shoulder", "right_hip"],
  ["left_hip", "right_hip"],
  ["left_hip", "left_knee"],
  ["left_knee", "left_ankle"],
  ["right_hip", "right_knee"],
  ["right_knee", "right_ankle"],
];

export interface Keypoint {
  /** Pixel coordinates in the source frame. */
  x: number;
  y: number;
  score: number;
}

export interface Pose {
  /** 17 keypoints in KEYPOINT_NAMES order. */
  keypoints: Keypoint[];
  score: number;
  sourceWidth?: number;
  sourceHeight?: number;
}

/** Below this a keypoint is treated as missing. */
export const MIN_KEYPOINT_SCORE = 0.15;

/** BR-CC-01 â€” a rep counts once ROM reaches 70% of the standard range. */
export const VALID_REP_ROM = 70;

export function normalizeKeypointName(name: string): KeypointName {
  if (KEYPOINT_NAMES.includes(name as KeypointName)) {
    return name as KeypointName;
  }
  const leftVariant = `left_${name}` as KeypointName;
  if (KEYPOINT_NAMES.includes(leftVariant)) {
    return leftVariant;
  }
  return name as KeypointName;
}

export function keypoint(pose: Pose, name: string): Keypoint | null {
  const normName = normalizeKeypointName(name);
  const index = KEYPOINT_NAMES.indexOf(normName);
  if (index === -1) {
    return null;
  }
  const point = pose.keypoints[index];
  if (point && point.score >= MIN_KEYPOINT_SCORE) {
    return point;
  }

  // If primary side keypoint is obscured, try opposite side fallback (e.g. left_hip -> right_hip)
  const altName = normName.startsWith("left_")
    ? normName.replace("left_", "right_")
    : normName.startsWith("right_")
      ? normName.replace("right_", "left_")
      : null;
  if (altName) {
    const altIndex = KEYPOINT_NAMES.indexOf(altName as KeypointName);
    if (altIndex !== -1) {
      const altPoint = pose.keypoints[altIndex];
      if (altPoint && altPoint.score >= MIN_KEYPOINT_SCORE) {
        return altPoint;
      }
    }
  }

  return null;
}

export function isPoseUsable(pose: Pose): boolean {
  const hasLeftUpper =
    keypoint(pose, "left_shoulder") !== null && keypoint(pose, "left_hip") !== null;
  const hasRightUpper =
    keypoint(pose, "right_shoulder") !== null && keypoint(pose, "right_hip") !== null;
  const hasAnyShoulder =
    keypoint(pose, "left_shoulder") !== null || keypoint(pose, "right_shoulder") !== null;
  const hasAnyHip = keypoint(pose, "left_hip") !== null || keypoint(pose, "right_hip") !== null;

  return hasLeftUpper || hasRightUpper || (hasAnyShoulder && hasAnyHip);
}

/** Interior angle at vertex `b`, in degrees (0-180). */
export function jointAngle(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
): number {
  const abX = a.x - b.x;
  const abY = a.y - b.y;
  const cbX = c.x - b.x;
  const cbY = c.y - b.y;
  const abLen = Math.hypot(abX, abY);
  const cbLen = Math.hypot(cbX, cbY);
  if (abLen === 0 || cbLen === 0) {
    return 0;
  }
  const cosine = (abX * cbX + abY * cbY) / (abLen * cbLen);
  const clamped = Math.min(1, Math.max(-1, cosine));
  return (Math.acos(clamped) * 180) / Math.PI;
}

export function spineAngle(pose: Pose): number | null {
  const shoulder = keypoint(pose, "shoulder");
  const hip = keypoint(pose, "hip");
  if (!shoulder || !hip) {
    return null;
  }
  const dx = shoulder.x - hip.x;
  const dy = shoulder.y - hip.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) {
    return 0;
  }
  // Angle with vertical vector [0, -1]
  const cosine = -dy / len;
  const clamped = Math.min(1, Math.max(-1, cosine));
  return (Math.acos(clamped) * 180) / Math.PI;
}

export function angleOfJoints(pose: Pose, joints?: [string, string, string]): number | null {
  if (!joints || !Array.isArray(joints) || joints.length < 3) {
    return null;
  }
  let [a, b, c] = joints.map((name) => keypoint(pose, name as KeypointName));
  if (!a || !b || !c) {
    const altJoints = joints.map((name) => {
      if (name.startsWith("left_")) return name.replace("left_", "right_");
      if (name.startsWith("right_")) return name.replace("right_", "left_");
      return name;
    });
    const [altA, altB, altC] = altJoints.map((name) => keypoint(pose, name as KeypointName));
    if (altA && altB && altC) {
      a = altA;
      b = altB;
      c = altC;
    } else {
      return null;
    }
  }
  return jointAngle(a, b, c);
}

export function romPercent(angleDeg: number, range: RomRange): number {
  const span = range.endDeg - range.startDeg;
  if (span === 0) {
    return 0;
  }
  const travelled = (angleDeg - range.startDeg) / span;
  return Math.min(100, Math.max(0, travelled * 100));
}

export type RepPhase = "start" | "moving_to_target" | "target_reached" | "moving_to_start";

export interface RepCounterState {
  phase: RepPhase;
  count: number;
  /** Deepest ROM reached in the current rep. */
  peakRom: number;
  /** ROM of every completed rep, in order. */
  completedRoms: number[];
}

/** Hysteresis thresholds for strict 5-step sequential phase transitions. */
const START_ROM_MAX = 30;
const MOVING_START_MIN = 20;
const TARGET_REACH_MIN = 60;
const MOVING_START_MAX = 70;

export function createRepCounter(): RepCounterState {
  return { phase: "start", count: 0, peakRom: 0, completedRoms: [] };
}

export interface RepCounterTick {
  state: RepCounterState;
  /** Set on the frame where a rep closes â€” null otherwise. */
  completedRep: { repNumber: number; romPercentage: number; counted: boolean } | null;
}

export function feedRepCounter(state: RepCounterState, rom: number): RepCounterTick {
  const peakRom = Math.max(state.peakRom, rom);

  switch (state.phase) {
    case "start": {
      if (rom >= MOVING_START_MIN) {
        return {
          state: { ...state, phase: "moving_to_target", peakRom },
          completedRep: null,
        };
      }
      return { state: { ...state, peakRom: 0 }, completedRep: null };
    }

    case "moving_to_target": {
      if (rom >= TARGET_REACH_MIN) {
        return {
          state: { ...state, phase: "target_reached", peakRom },
          completedRep: null,
        };
      }
      if (rom <= START_ROM_MAX) {
        return {
          state: { ...state, phase: "start", peakRom: 0 },
          completedRep: null,
        };
      }
      return { state: { ...state, peakRom }, completedRep: null };
    }

    case "target_reached": {
      if (rom <= START_ROM_MAX) {
        const counted = peakRom >= VALID_REP_ROM;
        if (!counted) {
          return {
            state: { ...state, phase: "start", peakRom: 0 },
            completedRep: null,
          };
        }
        const count = state.count + 1;
        const completedRoms = [...state.completedRoms, peakRom];
        return {
          state: { phase: "start", count, peakRom: 0, completedRoms },
          completedRep: { repNumber: count, romPercentage: Math.round(peakRom), counted: true },
        };
      }
      if (rom <= MOVING_START_MAX) {
        return {
          state: { ...state, phase: "moving_to_start", peakRom },
          completedRep: null,
        };
      }
      return { state: { ...state, peakRom }, completedRep: null };
    }

    case "moving_to_start": {
      if (rom <= START_ROM_MAX) {
        const counted = peakRom >= VALID_REP_ROM;
        if (!counted) {
          return {
            state: { ...state, phase: "start", peakRom: 0 },
            completedRep: null,
          };
        }
        const count = state.count + 1;
        const completedRoms = [...state.completedRoms, peakRom];
        return {
          state: { phase: "start", count, peakRom: 0, completedRoms },
          completedRep: { repNumber: count, romPercentage: Math.round(peakRom), counted: true },
        };
      }
      return { state: { ...state, peakRom }, completedRep: null };
    }

    default: {
      return { state: { ...state, phase: "start", peakRom: 0 }, completedRep: null };
    }
  }
}

/** FR-CC-03 â€” codes of every rule the current pose violates. */
export function evaluateRules(rules: FormRule[], pose: Pose): string[] {
  if (!rules || !Array.isArray(rules) || !pose) {
    return [];
  }
  const codes: string[] = [];
  for (const rule of rules) {
    if (!rule || !rule.joints) {
      continue;
    }
    const angle = angleOfJoints(pose, rule.joints);
    if (angle === null) {
      continue;
    }
    const violated =
      rule.kind === "angle-below" ? angle < rule.thresholdDeg : angle > rule.thresholdDeg;
    if (violated) {
      codes.push(rule.code);
    }
  }
  return codes;
}

export interface FormScoreInput {
  /** Mean ROM of the counted reps (0-100). */
  averageRom: number;
  /** Rule violations recorded during the set. */
  errorCount: number;
  /** Reps performed. */
  repCount: number;
  /** Mean seconds per rep; outside 1.5-4s costs a little. */
  secondsPerRep?: number;
}

export function formScore(input: FormScoreInput): number {
  const romPart = Math.min(100, Math.max(0, input.averageRom)) * 0.7;

  const errorsPerRep = input.repCount > 0 ? input.errorCount / input.repCount : input.errorCount;
  const alignmentPart = Math.max(0, 20 - errorsPerRep * 20);

  const tempo = input.secondsPerRep ?? 2.5;
  const tempoPenalty = tempo < 1.5 ? (1.5 - tempo) * 6 : tempo > 4 ? (tempo - 4) * 3 : 0;
  const tempoPart = Math.max(0, 10 - tempoPenalty);

  return Math.round(Math.min(100, Math.max(0, romPart + alignmentPart + tempoPart)));
}

export type CalibrationDistance = "too-far" | "too-close" | "ok" | "unknown";
export type CalibrationLighting = "low" | "ok";

export function calibrationDistance(pose: Pose, frameHeight: number): CalibrationDistance {
  if (frameHeight <= 0 || !isPoseUsable(pose)) {
    return "unknown";
  }
  const visible = pose.keypoints.filter((point) => point.score >= MIN_KEYPOINT_SCORE);
  if (visible.length < 6) {
    return "unknown";
  }
  const top = Math.min(...visible.map((point) => point.y));
  const bottom = Math.max(...visible.map((point) => point.y));
  const coverage = (bottom - top) / frameHeight;
  if (coverage < 0.55) {
    return "too-far";
  }
  if (coverage > 0.85) {
    return "too-close";
  }
  return "ok";
}

/** Mean luma of a downsampled frame, 0-255. */
export const MIN_FRAME_BRIGHTNESS = 45;


export function calibrationLighting(meanBrightness: number): CalibrationLighting {
  return meanBrightness < MIN_FRAME_BRIGHTNESS ? "low" : "ok";
}

export function calibrationHint(
  distance: CalibrationDistance,
  lighting: CalibrationLighting,
  lang: AppLocale = "en",
): string {
  if (lang === "vi") {
    if (lighting === "low") {
      return "Thiếu ánh sáng — hãy bật thêm đèn để camera nhận diện rõ hơn.";
    }
    if (distance === "too-far") {
      return "Bạn đang đứng hơi xa — hãy tiến lại gần camera hơn (khoảng 2 mét).";
    }
    if (distance === "too-close") {
      return "Bạn đang đứng quá gần — hãy lùi ra xa camera (khoảng 2 mét) để thấy toàn thân.";
    }
    if (distance === "unknown") {
      return "Hãy đứng vào khung hình để camera nhìn thấy toàn thân của bạn.";
    }
    return "Khung hình chuẩn rồi — giữ nguyên tư thế để bắt đầu.";
  }

  if (lighting === "low") {
    return "Too dark to track — add some light.";
  }
  if (distance === "too-far") {
    return "Step closer, about two metres from the camera.";
  }
  if (distance === "too-close") {
    return "Step back, about two metres from the camera.";
  }
  if (distance === "unknown") {
    return "Stand where the camera can see your whole body.";
  }
  return "Framing looks good — you're ready.";
}

export interface FatigueLevel {
  label: "Exhausted" | "High" | "Moderate" | "Light";
  color: string;
}

export function getFatigueLevel(pct: number): FatigueLevel {
  if (pct >= 85) return { label: "Exhausted", color: "var(--color-danger)" };
  if (pct >= 70) return { label: "High", color: "var(--color-effort)" };
  if (pct >= 50) return { label: "Moderate", color: "var(--color-recovery)" };
  return { label: "Light", color: "var(--color-action)" };
}
