import type { RepLogEntry } from "./types";

const MAX_HOLD_SECONDS = 14_400;
const MAX_RECORDED_REPS = 1_000;
const MAX_TRACKED_FRAMES = 10_000_000;
const MAX_TRACKED_ERRORS = 10_000_000;

export type EdgeCheckpoint = {
  version: 1;
  ruleKey: string;
  value: number;
  elapsedMs: number;
  holdMs: number;
  scoreSum: number;
  scoreCount: number;
  frameIndex: number;
  errorCount: number;
  completed: boolean;
  reason: string;
  reps: (Omit<RepLogEntry, "romPercentage"> & { romPercentage: number | null })[];
};

export function readEdgeCheckpoint(
  value: unknown,
  ruleKey: string,
  timed: boolean,
  ceiling: number,
): EdgeCheckpoint {
  if (!value || typeof value !== "object") throw new Error("Camera progress is invalid.");
  const item = value as EdgeCheckpoint;
  const whole = (number: unknown, maximum: number) =>
    typeof number === "number" && Number.isInteger(number) && number >= 0 && number <= maximum;
  if (
    item.version !== 1 ||
    item.ruleKey !== ruleKey ||
    !whole(item.value, timed ? MAX_HOLD_SECONDS : MAX_RECORDED_REPS) ||
    !whole(item.frameIndex, MAX_TRACKED_FRAMES) ||
    !whole(item.scoreCount, item.frameIndex) ||
    (item.value > 0 && item.frameIndex === 0) ||
    !whole(item.errorCount, MAX_TRACKED_ERRORS) ||
    !Number.isFinite(item.scoreSum) ||
    item.scoreSum < 0 ||
    item.scoreSum > item.scoreCount * 100 ||
    !Number.isFinite(item.elapsedMs) ||
    item.elapsedMs < 0 ||
    item.elapsedMs > ceiling ||
    !Number.isFinite(item.holdMs) ||
    item.holdMs < 0 ||
    item.holdMs > item.elapsedMs ||
    (timed && Math.floor(item.holdMs / 1000) !== item.value) ||
    typeof item.completed !== "boolean" ||
    typeof item.reason !== "string" ||
    item.reason.length > 128 ||
    !Array.isArray(item.reps) ||
    item.reps.length !== (timed ? 0 : item.value)
  )
    throw new Error("Saved camera progress does not match these exercise rules.");
  const reps = item.reps.map((rep, index) => {
    if (
      !rep ||
      rep.repNumber !== index + 1 ||
      (rep.romPercentage !== null &&
        (!Number.isFinite(rep.romPercentage) ||
          rep.romPercentage < 0 ||
          rep.romPercentage > 100)) ||
      !Array.isArray(rep.errorCodes) ||
      rep.errorCodes.length > 128 ||
      rep.errorCodes.some((code) => typeof code !== "string" || code.length > 128) ||
      (rep.jointAngles &&
        (typeof rep.jointAngles !== "object" ||
          Object.keys(rep.jointAngles).length > 128 ||
          Object.values(rep.jointAngles).some((angle) => !Number.isFinite(angle))))
    )
      throw new Error("Saved camera telemetry is invalid.");
    return {
      ...rep,
      errorCodes: [...rep.errorCodes],
      ...(rep.jointAngles ? { jointAngles: { ...rep.jointAngles } } : {}),
    };
  });
  return { ...item, reps };
}
