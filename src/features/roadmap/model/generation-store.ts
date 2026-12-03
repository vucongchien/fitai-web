import type {
  RoadmapGenerationStatusView,
  RoadmapGenerationView,
} from "@/shared/roadmap/roadmap-generation";
import { isGenerationUnfinished } from "@/shared/roadmap/roadmap-generation";

type Listener = () => void;

let current: RoadmapGenerationView | null = null;
const listeners = new Set<Listener>();
const announced = new Set<string>();

/** The latest roadmap generation, shared by the card, the watcher and push. */
export const generationStore = {
  get: (): RoadmapGenerationView | null => current,
  set(next: RoadmapGenerationView | null) {
    current = next;
    for (const listener of listeners) {
      listener();
    }
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** True the first time an outcome is seen: push and polling show one toast between them. */
  announce(generationId: string, status: RoadmapGenerationStatusView): boolean {
    const key = `${generationId}:${status}`;
    if (announced.has(key)) {
      return false;
    }
    announced.add(key);
    return true;
  },
  /** Tests only. */
  reset() {
    current = null;
    listeners.clear();
    announced.clear();
  },
};

/** The outcome to announce once a generation finishes. */
export function finishedOutcome(
  previous: RoadmapGenerationView | null,
  next: RoadmapGenerationView | null,
): "succeeded" | "failed" | null {
  if (!previous || !next || previous.id !== next.id || !isGenerationUnfinished(previous)) {
    return null;
  }
  return next.status === "succeeded" || next.status === "failed" ? next.status : null;
}
