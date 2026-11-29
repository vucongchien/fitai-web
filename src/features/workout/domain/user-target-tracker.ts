// Persistent Single-Target Tracker with Re-ID Embedding and 45-Frame Anti-Drop

import {
  type BoundingBox,
  cosineSimilarity,
  l2Normalize,
} from "@/features/workout/domain/onnx-reid";

export interface PersonCandidate {
  idx: number;
  id: number;
  bbox: BoundingBox;
  score: number;
  keypoints: { x: number; y: number; score: number }[];
  embedding?: Float32Array | null;
  sim?: number;
  isTarget?: boolean;
}

export interface TrackerResult {
  targetIdx: number | null;
  targetCandidate: PersonCandidate | null;
  candidates: PersonCandidate[];
  status: "LOCKED" | "OCCLUDED_SEARCHING" | "IDLE";
}

export function computeIoU(b1: BoundingBox, b2: BoundingBox): number {
  const interX1 = Math.max(b1.x1, b2.x1);
  const interY1 = Math.max(b1.y1, b2.y1);
  const interX2 = Math.min(b1.x2, b2.x2);
  const interY2 = Math.min(b1.y2, b2.y2);
  const interW = Math.max(0, interX2 - interX1);
  const interH = Math.max(0, interY2 - interY1);
  const interArea = interW * interH;
  const area1 = Math.max(0, b1.x2 - b1.x1) * Math.max(0, b1.y2 - b1.y1);
  const area2 = Math.max(0, b2.x2 - b2.x1) * Math.max(0, b2.y2 - b2.y1);
  const union = area1 + area2 - interArea;
  if (union <= 1e-6) return 0;
  return interArea / union;
}

interface ActiveSpatialTrack {
  id: number;
  bbox: BoundingBox;
  lastSeenFrame: number;
}

export class UserTargetTracker {
  private targetId: number | null = null;
  private targetEmbedding: Float32Array | null = null;
  private lastKnownBbox: BoundingBox | null = null;
  private lastSeenFrame = 0;
  private nextTrackId = 1;
  private activeTracks: ActiveSpatialTrack[] = [];

  readonly maxMissingFrames: number;
  readonly simThresh: number;
  readonly updateInterval: number;
  readonly emaAlpha: number;

  private updateHistory: string[] = [];

  constructor(options?: {
    maxMissingFrames?: number;
    simThresh?: number;
    updateInterval?: number;
    emaAlpha?: number;
  }) {
    this.maxMissingFrames = options?.maxMissingFrames ?? 45;
    this.simThresh = options?.simThresh ?? 0.65;
    this.updateInterval = options?.updateInterval ?? 30;
    this.emaAlpha = options?.emaAlpha ?? 0.15;
  }

  getTargetId(): number | null {
    return this.targetId;
  }

  getTargetEmbedding(): Float32Array | null {
    return this.targetEmbedding;
  }

  getLastKnownBbox(): BoundingBox | null {
    return this.lastKnownBbox;
  }

  getUpdateHistory(): string[] {
    return [...this.updateHistory];
  }

  reset(): void {
    this.targetId = null;
    this.targetEmbedding = null;
    this.lastKnownBbox = null;
    this.lastSeenFrame = 0;
    this.activeTracks = [];
    this.updateHistory = [];
  }

  assignPersistentIds(candidates: PersonCandidate[], frameIdx: number): void {
    const matchedTrackIds = new Set<number>();

    for (const c of candidates) {
      let bestTrackId: number | null = null;
      let bestIou = 0.25;

      for (const track of this.activeTracks) {
        if (matchedTrackIds.has(track.id)) continue;
        const iou = computeIoU(c.bbox, track.bbox);
        if (iou > bestIou) {
          bestIou = iou;
          bestTrackId = track.id;
        }
      }

      if (bestTrackId !== null) {
        c.id = bestTrackId;
        matchedTrackIds.add(bestTrackId);
        const trk = this.activeTracks.find((t) => t.id === bestTrackId);
        if (trk) {
          trk.bbox = { ...c.bbox };
          trk.lastSeenFrame = frameIdx;
        }
      } else {
        const newId = this.nextTrackId++;
        c.id = newId;
        this.activeTracks.push({
          bbox: { ...c.bbox },
          id: newId,
          lastSeenFrame: frameIdx,
        });
      }
    }

    this.activeTracks = this.activeTracks.filter(
      (t) => frameIdx - t.lastSeenFrame <= 60,
    );
  }

  processFrame(
    candidates: PersonCandidate[],
    frameIdx: number,
    autoAssignTrackIds = false,
  ): TrackerResult {
    if (autoAssignTrackIds) {
      this.assignPersistentIds(candidates, frameIdx);
    }
    let targetIdx: number | null = null;

    if (candidates.length === 0) {
      if (
        this.targetId !== null &&
        frameIdx - this.lastSeenFrame > this.maxMissingFrames
      ) {
        this.reset();
      }
      return {
        candidates: [],
        status: this.targetId !== null ? "OCCLUDED_SEARCHING" : "IDLE",
        targetCandidate: null,
        targetIdx: null,
      };
    }

    // 1. Initial Target Selection: Lock person with largest BBox area
    if (this.targetId === null) {
      let maxArea = -1;
      let bestIdx = 0;

      for (let i = 0; i < candidates.length; i += 1) {
        const c = candidates[i]!;
        const area = (c.bbox.x2 - c.bbox.x1) * (c.bbox.y2 - c.bbox.y1);
        if (area > maxArea) {
          maxArea = area;
          bestIdx = i;
        }
      }

      const initialTarget = candidates[bestIdx]!;
      this.targetId = initialTarget.id;
      this.targetEmbedding = initialTarget.embedding ? new Float32Array(initialTarget.embedding) : null;
      this.lastKnownBbox = { ...initialTarget.bbox };
      this.lastSeenFrame = frameIdx;
      targetIdx = bestIdx;

      this.updateHistory.push(
        `[F:${frameIdx}] LOCKED TARGET ID ${this.targetId} (Area: ${Math.round(maxArea)})`,
      );
      if (this.updateHistory.length > 8) {
        this.updateHistory.shift();
      }
    }

    // 2. Compute similarity for all candidates against targetEmbedding
    for (let i = 0; i < candidates.length; i += 1) {
      const c = candidates[i]!;
      c.sim = this.targetEmbedding && c.embedding
        ? cosineSimilarity(this.targetEmbedding, c.embedding)
        : 0;

      const isTarget = c.id === this.targetId;
      c.isTarget = isTarget;
      if (isTarget) {
        targetIdx = i;
      }
    }

    // 3. Persistent follow vs 45-frame Anti-Drop recovery
    if (targetIdx === null) {
      const missingFrames = frameIdx - this.lastSeenFrame;

      if (missingFrames <= this.maxMissingFrames) {
        // Find candidate with highest similarity
        let bestCandidate: PersonCandidate | null = null;
        let bestSim = -1;
        let bestCandIdx = -1;

        for (let i = 0; i < candidates.length; i += 1) {
          const c = candidates[i]!;
          if ((c.sim ?? 0) > bestSim) {
            bestSim = c.sim ?? 0;
            bestCandidate = c;
            bestCandIdx = i;
          }
        }

        if (bestCandidate && bestSim >= this.simThresh) {
          // Re-ID Recover Target
          const oldId = this.targetId;
          this.targetId = bestCandidate.id;
          bestCandidate.isTarget = true;
          targetIdx = bestCandIdx;
          this.lastKnownBbox = { ...bestCandidate.bbox };
          this.lastSeenFrame = frameIdx;

          this.updateHistory.push(
            `[F:${frameIdx}] RECOVER ID ${oldId} -> ${this.targetId} (Sim: ${bestSim.toFixed(2)} >= ${this.simThresh})`,
          );
          if (this.updateHistory.length > 8) {
            this.updateHistory.shift();
          }
        } else {
          // Block stranger: no candidate matches target embedding >= simThresh
          // All candidates remain isTarget = false. Target is considered occluded.
        }
      } else {
        // Missing > 45 frames: user left scene completely, reset and lock new target
        this.reset();
        return this.processFrame(candidates, frameIdx);
      }
    } else {
      // Target is actively tracked
      const currentTarget = candidates[targetIdx]!;
      this.lastKnownBbox = { ...currentTarget.bbox };
      this.lastSeenFrame = frameIdx;

      // Ensure targetEmbedding is initialized if it was missing initially
      if (!this.targetEmbedding && currentTarget.embedding) {
        this.targetEmbedding = new Float32Array(currentTarget.embedding);
      }

      // Periodic EMA update every updateInterval frames
      if (
        frameIdx % this.updateInterval === 0 &&
        this.targetEmbedding &&
        currentTarget.embedding
      ) {
        const simCheck = cosineSimilarity(this.targetEmbedding, currentTarget.embedding);
        if (simCheck >= 0.5) {
          for (let k = 0; k < this.targetEmbedding.length; k += 1) {
            this.targetEmbedding[k] =
              (1 - this.emaAlpha) * this.targetEmbedding[k]! +
              this.emaAlpha * currentTarget.embedding[k]!;
          }
          l2Normalize(this.targetEmbedding);

          this.updateHistory.push(
            `[F:${frameIdx}] EMA UPDATE (Sim: ${simCheck.toFixed(2)})`,
          );
          if (this.updateHistory.length > 8) {
            this.updateHistory.shift();
          }
        }
      }
    }

    const targetCandidate = targetIdx !== null ? candidates[targetIdx]! : null;
    const status = targetIdx !== null
      ? "LOCKED"
      : this.targetId !== null
        ? "OCCLUDED_SEARCHING"
        : "IDLE";

    return {
      candidates,
      status,
      targetCandidate,
      targetIdx,
    };
  }
}
