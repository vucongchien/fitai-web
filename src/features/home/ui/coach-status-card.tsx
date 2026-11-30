"use client";

import { Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { completeProfileHref, formatMissingFields } from "@/features/profile/model/missing-fields";
import { generationStore } from "@/features/roadmap/model/generation-store";
import type { RoadmapGenerationView } from "@/features/roadmap/model/roadmap-generation";
import { isGenerationUnfinished } from "@/features/roadmap/model/roadmap-generation";
import {
  cancelRoadmapGenerationAction,
  startRoadmapGenerationAction,
} from "@/features/roadmap/server/coaching-actions";
import { Button, buttonVariants } from "@/shared/ui/button";
import { toast } from "@/shared/ui/toast";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

interface CoachStatusCardProps {
  /** The latest generation as the server read it with the page. */
  generation: RoadmapGenerationView | null;
  hasActiveRoadmap: boolean;
  /** Profile field codes a roadmap / a daily menu still needs. */
  missingForPlan: string[];
  missingForMenu: string[];
  /** The page to come back to after completing the profile. */
  from: string;
}

/** Minutes since a timestamp, for "started 3 min ago". */
function minutesSince(iso: string | undefined, now: number): number {
  const at = iso ? Date.parse(iso) : Number.NaN;
  return Number.isFinite(at) ? Math.max(0, Math.floor((now - at) / 60_000)) : 0;
}

/** Where the athlete's plan stands, on Home and Roadmap. */
export function CoachStatusCard({
  generation,
  hasActiveRoadmap,
  missingForPlan,
  missingForMenu,
  from,
}: CoachStatusCardProps) {
  const live = useSyncExternalStore(generationStore.subscribe, generationStore.get, () => null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  // The server's view comes with the page; the store carries what happened since
  // (a start, a cancel, the watcher). A different, older store entry is ignored.
  const current =
    live && (!generation || live.id === generation.id || live.createdAt >= generation.createdAt)
      ? live
      : generation;
  const unfinished = isGenerationUnfinished(current);
  const now = Date.now();

  const missing = [...new Set([...missingForPlan, ...missingForMenu])];
  const menuHint =
    missingForMenu.length > 0 ? (
      <Link
        className="coach-status-card__hint"
        href={completeProfileHref(from)}
        transitionTypes={NAV_FORWARD}
      >
        Add {formatMissingFields(missingForMenu)} to also get a daily menu
      </Link>
    ) : null;

  if (hasActiveRoadmap && !unfinished && missingForMenu.length === 0) {
    return null;
  }

  const startPlan = async () => {
    setBusy(true);
    try {
      const res = await startRoadmapGenerationAction();
      if (res.ok) {
        generationStore.set(res.generation);
      } else {
        toast.error(res.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const cancelPlan = async () => {
    if (!current) {
      return;
    }
    setBusy(true);
    try {
      const res = await cancelRoadmapGenerationAction(current.id);
      if (res.ok) {
        generationStore.set(res.generation);
      } else {
        toast.error(res.message);
      }
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  if (unfinished && current) {
    const queued = current.status === "queued";
    return (
      <section className="coach-status-card" aria-labelledby="coach-status-title">
        <div className="coach-status-card__body" role="status" aria-live="polite">
          <Loader2 aria-hidden="true" className="coach-status-card__spinner" size={18} />
          <div>
            <h3 id="coach-status-title">
              {queued ? "Waiting in line to build your plan…" : "Your coach is building your plan…"}
            </h3>
            <p>
              You can keep using the app; we'll let you know when it's ready.
              {current.pendingProfileChange ? " Your latest changes will be applied." : ""}
            </p>
            {menuHint}
          </div>
        </div>
        <p className="coach-status-card__meta" aria-hidden="true">
          Started {minutesSince(current.startedAt ?? current.createdAt, now)} min ago
        </p>
        {confirming ? (
          <div className="coach-status-card__actions">
            <span>Stop creating your plan?</span>
            <Button disabled={busy} onClick={cancelPlan} size="medium" variant="secondary">
              Yes, stop
            </Button>
            <Button
              disabled={busy}
              onClick={() => setConfirming(false)}
              size="medium"
              variant="quiet"
            >
              Keep going
            </Button>
          </div>
        ) : (
          <div className="coach-status-card__actions">
            <Button
              disabled={busy}
              onClick={() => setConfirming(true)}
              size="medium"
              variant="quiet"
            >
              Cancel
            </Button>
          </div>
        )}
      </section>
    );
  }

  if (missingForPlan.length > 0 || hasActiveRoadmap) {
    const purpose =
      missingForPlan.length === 0
        ? "your daily menu"
        : missingForMenu.length === 0
          ? "your training plan"
          : "your training plan and daily menu";
    return (
      <section className="coach-status-card" aria-labelledby="coach-status-title">
        <div className="coach-status-card__body">
          <Sparkles aria-hidden="true" size={18} />
          <div>
            <h3 id="coach-status-title">Complete your profile</h3>
            <p>
              Add {formatMissingFields(missing)} to get {purpose}.
            </p>
          </div>
        </div>
        <div className="coach-status-card__actions">
          <Link
            className={buttonVariants({ variant: "primary", size: "medium" })}
            href={completeProfileHref(from)}
            transitionTypes={NAV_FORWARD}
          >
            Complete profile
          </Link>
        </div>
      </section>
    );
  }

  const failed = current?.status === "failed";
  const cancelled = current?.status === "cancelled";
  return (
    <section className="coach-status-card" aria-labelledby="coach-status-title">
      <div className="coach-status-card__body">
        <Sparkles aria-hidden="true" size={18} />
        <div>
          <h3 id="coach-status-title">
            {failed
              ? "We couldn't create your plan."
              : cancelled
                ? "You cancelled plan creation."
                : "Your coach can build your plan now."}
          </h3>
          <p>
            {failed
              ? "It was not your fault. Try again in a moment."
              : "It takes a minute or two in the background."}
          </p>
          {menuHint}
        </div>
      </div>
      <div className="coach-status-card__actions">
        <Button loading={busy} onClick={startPlan} size="medium" variant="primary">
          {failed ? "Try again" : "Create plan"}
        </Button>
      </div>
    </section>
  );
}
