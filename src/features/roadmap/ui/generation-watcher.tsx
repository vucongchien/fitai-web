"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";

import { finishedOutcome, generationStore } from "@/features/roadmap/model/generation-store";
import { getRoadmapGenerationAction } from "@/features/roadmap/server/coaching-actions";
import { isGenerationUnfinished } from "@/shared/roadmap/roadmap-generation";
import { toast } from "@/shared/ui/toast";

/** Poll interval while a generation is unfinished; push usually arrives first. */
export const GENERATION_POLL_MS = 30_000;

let outcomeText: Record<"succeeded" | "failed", string> = { succeeded: "", failed: "" };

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
    toast.success(outcomeText.succeeded);
  } else {
    toast.error(outcomeText.failed);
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
  const t = useTranslations("common.roadmapGeneration");
  const router = useRouter();
  refreshPage = () => router.refresh();
  outcomeText = { succeeded: t("ready"), failed: t("failed") };
  useSyncExternalStore(subscribeWatcher, generationStore.get, () => null);
  return null;
}
