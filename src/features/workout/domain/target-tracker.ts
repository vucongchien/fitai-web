// Target Tracking & Re-ID Manager matching inference_onnx_dual_track.py

import { calculateIoU, type DetectedPersonBBox } from "@/features/workout/domain/onnx-decode";

export interface TrackedBox {
  id: number;
  bbox: DetectedPersonBBox;
  missedFrames: number;
}

export class IoUTracker {
  private nextId = 1;
  private tracks: TrackedBox[] = [];
  private readonly maxMissedFrames: number;
  private readonly minIou: number;

  constructor(maxMissedFrames = 30, minIou = 0.3) {
    this.maxMissedFrames = maxMissedFrames;
    this.minIou = minIou;
  }

  reset(): void {
    this.nextId = 1;
    this.tracks = [];
  }

  update(bboxes: DetectedPersonBBox[]): { trackId: number; bbox: DetectedPersonBBox }[] {
    const matchedTrackIndices = new Set<number>();
    const results: { trackId: number; bbox: DetectedPersonBBox }[] = [];

    // Greedy bipartite matching based on IoU
    for (const bbox of bboxes) {
      let bestIou = -1;
      let bestTrackIdx = -1;

      for (let t = 0; t < this.tracks.length; t += 1) {
        if (matchedTrackIndices.has(t)) {
          continue;
        }
        const iou = calculateIoU(bbox, this.tracks[t]!.bbox);
        if (iou > bestIou && iou >= this.minIou) {
          bestIou = iou;
          bestTrackIdx = t;
        }
      }

      if (bestTrackIdx >= 0) {
        matchedTrackIndices.add(bestTrackIdx);
        const track = this.tracks[bestTrackIdx]!;
        track.bbox = bbox;
        track.missedFrames = 0;
        results.push({ bbox, trackId: track.id });
      } else {
        const newTrack: TrackedBox = {
          bbox,
          id: this.nextId,
          missedFrames: 0,
        };
        this.nextId += 1;
        this.tracks.push(newTrack);
        results.push({ bbox, trackId: newTrack.id });
      }
    }

    // Increment missed frames for unmatched tracks and purge dead tracks
    for (let t = this.tracks.length - 1; t >= 0; t -= 1) {
      if (!matchedTrackIndices.has(t)) {
        this.tracks[t]!.missedFrames += 1;
        if (this.tracks[t]!.missedFrames > this.maxMissedFrames) {
          this.tracks.splice(t, 1);
        }
      }
    }

    return results;
  }
}

export function normalizeL2(vec: Float32Array): Float32Array {
  let sumSq = 0;
  for (let i = 0; i < vec.length; i += 1) {
    sumSq += vec[i]! * vec[i]!;
  }
  const norm = Math.sqrt(sumSq) + 1e-6;
  const out = new Float32Array(vec.length);
  for (let i = 0; i < vec.length; i += 1) {
    out[i] = vec[i]! / norm;
  }
  return out;
}

export function cosineSimilarity(
  v1: Float32Array | null | undefined,
  v2: Float32Array | null | undefined,
): number {
  if (!v1 || !v2 || v1.length === 0 || v2.length === 0) {
    return 0;
  }
  let dot = 0;
  let norm1 = 0;
  let norm2 = 0;
  const len = Math.min(v1.length, v2.length);
  for (let i = 0; i < len; i += 1) {
    const val1 = v1[i]!;
    const val2 = v2[i]!;
    dot += val1 * val2;
    norm1 += val1 * val1;
    norm2 += val2 * val2;
  }
  const denom = Math.sqrt(norm1) * Math.sqrt(norm2) + 1e-6;
  return dot / denom;
}

export interface CandidateTarget {
  index: number;
  trackId: number;
  bbox: DetectedPersonBBox;
  embedding: Float32Array | null;
}

export interface ProcessedCandidate {
  index: number;
  trackId: number;
  bbox: DetectedPersonBBox;
  similarity: number;
  isTarget: boolean;
}

export interface TrackerProcessResult {
  targetIndex: number | null;
  candidates: ProcessedCandidate[];
  targetId: number | null;
  status: "LOCKED" | "SEARCHING" | "TIMEOUT_RESET";
}

export class UserTargetTracker {
  private targetId: number | null = null;
  private targetEmbedding: Float32Array | null = null;
  private lastKnownBbox: DetectedPersonBBox | null = null;
  private framesSinceLost = 0;
  readonly updateInterval: number;
  readonly simThresh: number;
  readonly lostTimeoutFrames: number;

  constructor(updateInterval = 30, simThresh = 0.65, lostTimeoutFrames = 45) {
    this.updateInterval = updateInterval;
    this.simThresh = simThresh;
    this.lostTimeoutFrames = lostTimeoutFrames;
  }

  reset(): void {
    this.targetId = null;
    this.targetEmbedding = null;
    this.lastKnownBbox = null;
    this.framesSinceLost = 0;
  }

  getTargetId(): number | null {
    return this.targetId;
  }

  getTargetEmbedding(): Float32Array | null {
    return this.targetEmbedding;
  }

  getLastKnownBbox(): DetectedPersonBBox | null {
    return this.lastKnownBbox;
  }

  processFrame(candidates: CandidateTarget[], frameIdx: number): TrackerProcessResult {
    if (candidates.length === 0) {
      if (this.targetId !== null) {
        this.framesSinceLost += 1;
        if (this.framesSinceLost > this.lostTimeoutFrames) {
          this.targetId = null;
          this.targetEmbedding = null;
          this.framesSinceLost = 0;
        }
      }
      return {
        candidates: [],
        status: "SEARCHING",
        targetId: this.targetId,
        targetIndex: null,
      };
    }

    let status: "LOCKED" | "SEARCHING" | "TIMEOUT_RESET" = "SEARCHING";

    // 1. Initial lock: Pick person with largest bbox area (closest to camera)
    if (this.targetId === null) {
      let largestIdx = 0;
      let maxArea = -1;
      for (let i = 0; i < candidates.length; i += 1) {
        const area = candidates[i]!.bbox.w * candidates[i]!.bbox.h;
        if (area > maxArea) {
          maxArea = area;
          largestIdx = i;
        }
      }

      const initialTarget = candidates[largestIdx]!;
      this.targetId = initialTarget.trackId;
      this.targetEmbedding = initialTarget.embedding ? normalizeL2(initialTarget.embedding) : null;
      this.lastKnownBbox = initialTarget.bbox;
      this.framesSinceLost = 0;
      status = "LOCKED";
    }

    // 2. Compute similarity for all candidate persons
    let targetIndex: number | null = null;
    const processedCandidates: ProcessedCandidate[] = [];

    for (const cand of candidates) {
      const sim = this.targetEmbedding
        ? cosineSimilarity(this.targetEmbedding, cand.embedding)
        : 1.0;
      const isTarget = cand.trackId === this.targetId;
      if (isTarget) {
        targetIndex = cand.index;
      }
      processedCandidates.push({
        bbox: cand.bbox,
        index: cand.index,
        isTarget,
        similarity: sim,
        trackId: cand.trackId,
      });
    }

    // 3. Target re-acquisition or stranger rejection upon occlusion / absence
    if (targetIndex === null) {
      this.framesSinceLost += 1;

      if (this.framesSinceLost <= this.lostTimeoutFrames) {
        // Within 45 frames: attempt Re-ID similarity recovery
        let bestSim = -1;
        let bestCandidateIdx = -1;
        for (let i = 0; i < processedCandidates.length; i += 1) {
          if (processedCandidates[i]!.similarity > bestSim) {
            bestSim = processedCandidates[i]!.similarity;
            bestCandidateIdx = i;
          }
        }

        if (bestCandidateIdx >= 0 && bestSim >= this.simThresh) {
          const recovered = processedCandidates[bestCandidateIdx]!;
          this.targetId = recovered.trackId;
          targetIndex = recovered.index;
          recovered.isTarget = true;
          this.framesSinceLost = 0;
          this.lastKnownBbox = recovered.bbox;
          status = "LOCKED";
        } else {
          // Reject stranger: sim < 0.65 -> do not allow stealing target
          status = "SEARCHING";
        }
      } else {
        // Exceeded 45 frames: timeout reset -> automatically lock largest person without threshold
        let largestIdx = 0;
        let maxArea = -1;
        for (let i = 0; i < processedCandidates.length; i += 1) {
          const area = processedCandidates[i]!.bbox.w * processedCandidates[i]!.bbox.h;
          if (area > maxArea) {
            maxArea = area;
            largestIdx = i;
          }
        }

        const newTarget = processedCandidates[largestIdx]!;
        this.targetId = newTarget.trackId;
        const matchingCand = candidates.find((c) => c.index === newTarget.index);
        this.targetEmbedding = matchingCand?.embedding ? normalizeL2(matchingCand.embedding) : null;
        this.lastKnownBbox = newTarget.bbox;
        this.framesSinceLost = 0;
        newTarget.isTarget = true;
        newTarget.similarity = 1.0;
        targetIndex = newTarget.index;
        status = "TIMEOUT_RESET";
      }
    } else {
      status = "LOCKED";
      this.framesSinceLost = 0;
      this.lastKnownBbox = candidates.find((c) => c.index === targetIndex)?.bbox ?? null;

      // 4. Periodic embedding update (EMA every 30 frames if similarity >= 0.5)
      if (frameIdx % this.updateInterval === 0 && this.targetEmbedding) {
        const currentCand = candidates.find((c) => c.index === targetIndex);
        if (currentCand?.embedding) {
          const simCheck = cosineSimilarity(this.targetEmbedding, currentCand.embedding);
          if (simCheck >= 0.5) {
            const updated = new Float32Array(this.targetEmbedding.length);
            for (let i = 0; i < updated.length; i += 1) {
              updated[i] = 0.85 * this.targetEmbedding[i]! + 0.15 * currentCand.embedding[i]!;
            }
            this.targetEmbedding = normalizeL2(updated);
          }
        }
      }
    }

    return {
      candidates: processedCandidates,
      status,
      targetId: this.targetId,
      targetIndex,
    };
  }
}
