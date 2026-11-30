"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";

import { finishedOutcome, generationStore } from "@/features/roadmap/model/generation-store";
import { isGenerationUnfinished } from "@/features/roadmap/model/roadmap-generation";
import { getRoadmapGenerationAction } from "@/features/roadmap/server/coaching-actions";
import { toast } from "@/shared/ui/toast";

/** Poll interval while a generation is unfinished; push usually arrives first. */
export const GENERATION_POLL_MS = 30_000;

/** Shows the outcome of a finished generation once and reloads the page data. */
export function announceOutcome(
  generationId: string,
  outcome: "succeeded" | "failed",
  refresh: () => void,
  withToast = true,
) {
  if (!generationStore.announce(generationId, outcome)) {
    return;
  }
  refresh();
  if (!withToast) {
    return;
  }
  if (outcome === "succeeded") {
    toast.success("Your training plan is ready.");
  } else {
    toast.error("We couldn't create your plan. Try again from Home.");
  }
}

let refreshPage: () => void = () => {};

/** Polls every 30 s while a generation is unfinished and the tab is visible. */
function watchGenerations(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const check = async () => {
    const previous = generationStore.get();
    const next = await getRoadmapGenerationAction();
    if (stopped) {
      return;
    }
    generationStore.set(next);
    const outcome = finishedOutcome(previous, next);
    if (outcome && next) {
      announceOutcome(next.id, outcome, () => refreshPage());
    }
  };

  const schedule = () => {
    clearTimeout(timer);
    if (
      stopped ||
      document.visibilityState !== "visible" ||
      !isGenerationUnfinished(generationStore.get())
    ) {
      return;
    }
    timer = setTimeout(async () => {
      await check();
      schedule();
    }, GENERATION_POLL_MS);
  };

  const onVisible = () => {
    if (document.visibilityState === "visible" && isGenerationUnfinished(generationStore.get())) {
      void check().then(schedule);
    } else {
      clearTimeout(timer);
    }
  };

  const unsubscribe = generationStore.subscribe(schedule);
  document.addEventListener("visibilitychange", onVisible);
  // Learn of a generation queued elsewhere (another tab, the profile event).
  void check().then(schedule);

  return () => {
    stopped = true;
    clearTimeout(timer);
    unsubscribe();
    document.removeEventListener("visibilitychange", onVisible);
  };
}

function subscribeWatcher(onChange: () => void): () => void {
  const stopWatching = watchGenerations();
  const unsubscribe = generationStore.subscribe(onChange);
  return () => {
    unsubscribe();
    stopWatching();
  };
}

/** Safety net for athletes without push, mounted once in the main layout. */
export function GenerationWatcher() {
  const router = useRouter();
  refreshPage = () => router.refresh();
  useSyncExternalStore(subscribeWatcher, generationStore.get, () => null);
  return null;
}
