export const MOBILE_BUDGET = {
  downloadBytes: 30_000_000,
  modelBytes: 15_000_000,
  minimumFps: 15,
  p95LatencyMs: 150,
  durationMs: 10 * 60 * 1000,
  requiredRuns: 3,
} as const;

export function summarizeFrames(latencies: readonly number[], durationMs: number) {
  if (durationMs <= 0 || latencies.length === 0) return undefined;
  if (latencies.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new Error("Frame latency must be a finite non-negative number.");
  }
  const sorted = [...latencies].sort((left, right) => left - right);
  const p95LatencyMs = sorted[Math.ceil(sorted.length * 0.95) - 1]!;
  const fps = (latencies.length * 1000) / durationMs;
  return { frames: latencies.length, durationMs, fps, p95LatencyMs };
}
