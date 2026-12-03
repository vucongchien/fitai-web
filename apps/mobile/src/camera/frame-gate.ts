import type { PoseFrame } from "./native-pose";

export class FrameGate {
  private stableSince?: number;
  private lastTimestamp = -Infinity;
  accept(frame: PoseFrame) {
    if (
      !Number.isFinite(frame.timestampMs) ||
      frame.timestampMs <= this.lastTimestamp ||
      frame.timestampMs - this.lastTimestamp > 500
    )
      this.stableSince = undefined;
    if (!Number.isFinite(frame.timestampMs) || frame.timestampMs <= this.lastTimestamp)
      return false;
    this.lastTimestamp = frame.timestampMs;
    if (
      frame.keypoints.length !== 17 ||
      !frame.keypoints.every(
        (point) =>
          Number.isFinite(point.x) &&
          Number.isFinite(point.y) &&
          Number.isFinite(point.score) &&
          point.x >= 0 &&
          point.x <= 1 &&
          point.y >= 0 &&
          point.y <= 1 &&
          point.score >= 0 &&
          point.score <= 1,
      ) ||
      ![5, 6, 11, 12, 15, 16].every((index) => {
        const point = frame.keypoints[index];
        return (
          point &&
          Number.isFinite(point.x) &&
          Number.isFinite(point.y) &&
          Number.isFinite(point.score) &&
          point.x > 0.02 &&
          point.x < 0.98 &&
          point.y > 0.02 &&
          point.y < 0.98 &&
          point.score >= 0.4
        );
      })
    ) {
      this.stableSince = undefined;
      return false;
    }
    this.stableSince ??= frame.timestampMs;
    return frame.timestampMs - this.stableSince >= 1500;
  }
}
