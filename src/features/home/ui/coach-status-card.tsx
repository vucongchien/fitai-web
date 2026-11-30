"use client";

import { AlertCircle, ArrowRight, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useState, useSyncExternalStore } from "react";

import { completeProfileHref, formatMissingFields } from "@/features/profile/model/missing-fields";
import { generationStore } from "@/features/roadmap/model/generation-store";
import type { RoadmapGenerationView } from "@/features/roadmap/model/roadmap-generation";
import { isGenerationUnfinished } from "@/features/roadmap/model/roadmap-generation";
import {
  cancelRoadmapGenerationAction,
  startRoadmapGenerationAction,
} from "@/features/roadmap/server/coaching-actions";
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

function minutesSince(iso: string | undefined, now: number): number {
  const at = iso ? Date.parse(iso) : Number.NaN;
  return Number.isFinite(at) ? Math.max(0, Math.floor((now - at) / 60_000)) : 0;
}

/** The banner layout shared by every status notice (icon, text, actions). */
export function StatusNotice({
  icon,
  title,
  live = false,
  children,
  actions,
}: {
  icon: ReactNode;
  title: string;
  live?: boolean;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="coach-status-card" aria-label={title}>
      <div
        className="coach-status-card__content"
        {...(live ? { role: "status", "aria-live": "polite" as const } : {})}
      >
        <div className="coach-status-card__icon">{icon}</div>
        <div className="coach-status-card__info">
          <h3>{title}</h3>
          {children}
        </div>
      </div>
      {actions ? <div className="coach-status-card__actions">{actions}</div> : null}
    </section>
  );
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

  // The server's view comes with the page; the store carries what happened since.
  const current =
    live && (!generation || live.id === generation.id || live.createdAt >= generation.createdAt)
      ? live
      : generation;
  const unfinished = isGenerationUnfinished(current);

  if (hasActiveRoadmap && !unfinished && missingForMenu.length === 0) {
    return null;
  }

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
    const minutes = minutesSince(current.startedAt ?? current.createdAt, Date.now());
    return (
      <StatusNotice
        icon={<Loader2 aria-hidden="true" className="coach-status-card__spinner" size={18} />}
        live
        title={
          current.status === "queued"
            ? "Waiting in line to build your plan…"
            : "Your coach is building your plan…"
        }
        actions={
          confirming ? (
            <>
              <span className="coach-status-card__question">Stop creating your plan?</span>
              <button
                className="coach-status-card__cta"
                disabled={busy}
                onClick={cancelPlan}
                type="button"
              >
                Yes, stop
              </button>
              <button
                className="coach-status-card__quiet"
                disabled={busy}
                onClick={() => setConfirming(false)}
                type="button"
              >
                Keep going
              </button>
            </>
          ) : (
            <button
              className="coach-status-card__quiet"
              disabled={busy}
              onClick={() => setConfirming(true)}
              type="button"
            >
              Cancel
            </button>
          )
        }
      >
        <p>
          You can keep using the app; we'll let you know when it's ready.
          {current.pendingProfileChange ? " Your latest changes will be applied." : ""}
          <span aria-hidden="true"> Started {minutes} min ago.</span>
        </p>
        {menuHint}
      </StatusNotice>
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
      <StatusNotice
        icon={<Sparkles aria-hidden="true" size={18} />}
        title="Complete your profile"
        actions={
          <Link
            className="coach-status-card__cta"
            href={completeProfileHref(from)}
            transitionTypes={NAV_FORWARD}
          >
            <span>Complete profile</span>
            <ArrowRight aria-hidden="true" size={14} />
          </Link>
        }
      >
        <p>
          Add {formatMissingFields(missing)} to get {purpose}.
        </p>
      </StatusNotice>
    );
  }

  const failed = current?.status === "failed";
  const cancelled = current?.status === "cancelled";
  return (
    <StatusNotice
      icon={
        failed ? (
          <AlertCircle aria-hidden="true" size={18} />
        ) : (
          <Sparkles aria-hidden="true" size={18} />
        )
      }
      title={
        failed
          ? "We couldn't create your plan."
          : cancelled
            ? "You cancelled plan creation."
            : "Your coach can build your plan now."
      }
      actions={
        <button
          className="coach-status-card__cta"
          disabled={busy}
          onClick={startPlan}
          type="button"
        >
          {failed ? "Try again" : "Create plan"}
        </button>
      }
    >
      <p>
        {failed
          ? "It was not your fault. Try again in a moment."
          : "It takes a minute or two in the background."}
      </p>
      {menuHint}
    </StatusNotice>
  );
}
