import type { RoadmapGeneration } from "../../../shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import { RoadmapGenerationStatus } from "../../../shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

export type RoadmapGenerationStatusView =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled";

/** A background roadmap generation as the app shows it. */
export interface RoadmapGenerationView {
  id: string;
  status: RoadmapGenerationStatusView;
  error: string;
  createdAt: string;
  startedAt?: string;
  pendingProfileChange: boolean;
}

const STATUS: Partial<Record<RoadmapGenerationStatus, RoadmapGenerationStatusView>> = {
  [RoadmapGenerationStatus.QUEUED]: "queued",
  [RoadmapGenerationStatus.RUNNING]: "running",
  [RoadmapGenerationStatus.SUCCEEDED]: "succeeded",
  [RoadmapGenerationStatus.FAILED]: "failed",
  [RoadmapGenerationStatus.CANCELLED]: "cancelled",
};

export function toRoadmapGenerationView(
  g: RoadmapGeneration | undefined,
): RoadmapGenerationView | null {
  const status = g ? STATUS[g.status] : undefined;
  if (!g || !status) {
    return null;
  }
  return {
    id: g.generationId,
    status,
    error: g.error,
    createdAt: g.createdAt,
    ...(g.startedAt ? { startedAt: g.startedAt } : {}),
    pendingProfileChange: g.pendingProfileChange,
  };
}

/** Whether the generation may still produce a roadmap. */
export function isGenerationUnfinished(g: RoadmapGenerationView | null | undefined): boolean {
  return g?.status === "queued" || g?.status === "running";
}
