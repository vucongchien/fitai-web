"use client";

import { AlertCircle, ArrowRight, Loader2, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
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
  /** Profile field codes still missing; the plan and the menu start once it is empty. */
  missingFields: string[];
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
  missingFields,
  from,
}: CoachStatusCardProps) {
  const tRoot = useTranslations();
  const tr = (key: string, fallback: string, values?: Record<string, string | number>) => {
    const fullKey = `home.coachStatus.${key}`;
    return tRoot.has(fullKey) ? tRoot(fullKey, values) : fallback;
  };
  const live = useSyncExternalStore(generationStore.subscribe, generationStore.get, () => null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  // The server's view comes with the page; the store carries what happened since.
  const current =
    live && (!generation || live.id === generation.id || live.createdAt >= generation.createdAt)
      ? live
      : generation;
  const unfinished = isGenerationUnfinished(current);

  if (hasActiveRoadmap && !unfinished && missingFields.length === 0) {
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
    const minutes = minutesSince(current.startedAt ?? current.createdAt, Date.now());
    return (
      <StatusNotice
        icon={<Loader2 aria-hidden="true" className="coach-status-card__spinner" size={18} />}
        live
        title={
          current.status === "queued"
            ? tr("queuedTitle", "Waiting in line to build your plan…")
            : tr("buildingTitle", "Your coach is building your plan…")
        }
        actions={
          confirming ? (
            <>
              <span className="coach-status-card__question">
                {tr("stopQuestion", "Stop creating your plan?")}
              </span>
              <button
                className="coach-status-card__cta"
                disabled={busy}
                onClick={cancelPlan}
                type="button"
              >
                {tr("yesStop", "Yes, stop")}
              </button>
              <button
                className="coach-status-card__quiet"
                disabled={busy}
                onClick={() => setConfirming(false)}
                type="button"
              >
                {tr("keepGoing", "Keep going")}
              </button>
            </>
          ) : (
            <button
              className="coach-status-card__quiet"
              disabled={busy}
              onClick={() => setConfirming(true)}
              type="button"
            >
              {tr("cancel", "Cancel")}
            </button>
          )
        }
      >
        <p>
          {tr("buildingBody", "You can keep using the app; we'll let you know when it's ready.")}
          {current.pendingProfileChange
            ? ` ${tr("pendingProfileChange", "Your latest changes will be applied.")}`
            : ""}
          <span aria-hidden="true">
            {" "}
            {tr("startedMinutesAgo", `Started ${minutes} min ago.`, { minutes })}
          </span>
        </p>
      </StatusNotice>
    );
  }

  if (missingFields.length > 0) {
    const formattedFields = formatMissingFields(missingFields);
    return (
      <StatusNotice
        icon={<Sparkles aria-hidden="true" size={18} />}
        title={tr("completeProfileTitle", "Complete your profile")}
        actions={
          <Link
            className="coach-status-card__cta"
            href={completeProfileHref(from)}
            transitionTypes={NAV_FORWARD}
          >
            <span>{tr("completeProfileCta", "Complete profile")}</span>
            <ArrowRight aria-hidden="true" size={14} />
          </Link>
        }
      >
        <p>
          {tr(
            "completeProfileBody",
            `Add ${formattedFields} to get your training plan and daily menu.`,
            { fields: formattedFields },
          )}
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
          ? tr("failedTitle", "We couldn't create your plan.")
          : cancelled
            ? tr("cancelledTitle", "You cancelled plan creation.")
            : tr("readyTitle", "Your coach can build your plan now.")
      }
      actions={
        <button
          className="coach-status-card__cta"
          disabled={busy}
          onClick={startPlan}
          type="button"
        >
          {failed ? tr("tryAgain", "Try again") : tr("createPlan", "Create plan")}
        </button>
      }
    >
      <p>
        {failed
          ? tr("failedBody", "It was not your fault. Try again in a moment.")
          : tr("readyBody", "It takes a minute or two in the background.")}
      </p>
    </StatusNotice>
  );
}
