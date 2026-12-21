"use client";

import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock3,
  Gauge,
  Info,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { useAIAdjustmentSync } from "@/features/roadmap/hooks/use-ai-adjustment-sync";
import type { SessionPlanPageData } from "@/shared/roadmap/roadmap-page.types";
import { buttonVariants } from "@/shared/ui/button";
import { AdHocBadge } from "@/shared/ui/training/ad-hoc-badge";
import { NAV_FORWARD } from "@/shared/ui/transition-types";
import { TripleLane } from "@/shared/ui/triple-lane";

interface SessionPlanViewProps {
  data: SessionPlanPageData;
}

const featureIconMap = {
  camera: Camera,
  zap: Zap,
  info: Info,
} as const;

export function SessionPlanView({ data }: SessionPlanViewProps) {
  const t = useTranslations("workout.sessionPlan");
  const tAdHoc = useTranslations("common.adHocSession");
  const { context } = useAIAdjustmentSync();
  const isAdjusting = Boolean(context?.isAdjusting && context.status === "in_progress");
  return (
    <>
      <div className="w-full space-y-6">
        <section className="workout-prep-hero">
          <TripleLane active="move" morph />
          <p className="utility-label">
            {data.day ? `${data.day} · ${data.date}` : t("plannedSession")}
          </p>
          <h1>{data.title}</h1>
          {data.isAdHoc ? <AdHocBadge /> : null}
          <p>{data.isAdHoc ? tAdHoc("description") : data.sessionDescription}</p>
          {(data.duration != null || data.targetRpe != null) && (
            <div className="session-facts">
              {data.duration != null && (
                <span>
                  <Clock3 aria-hidden="true" size={17} />
                  {t("durationMin", { duration: data.duration })}
                </span>
              )}
              {data.targetRpe != null && (
                <span>
                  <Gauge aria-hidden="true" size={17} />
                  {t("targetRpe", { rpe: data.targetRpe })}
                </span>
              )}
            </div>
          )}
        </section>

        <div className="flex flex-col gap-6">
          <section className="exercise-list">
            <div className="content-section__header">
              <h2>{t("todaysExercises")}</h2>
              <p>{t("movementsCount", { count: data.exercises.length })}</p>
            </div>
            <ol>
              {data.exercises.map((exercise, index) => (
                <li key={`${exercise.exerciseId}-${index}`}>
                  <span className="data-value">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <strong>{exercise.name}</strong>
                    <span>
                      {[
                        exercise.prescription,
                        exercise.rest && t("restSuffix", { rest: exercise.rest }),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <aside className="prep-aside">
            <section
              className={`prep-note${data.readinessNote.variant === "safe" ? " prep-note--safe" : ""}`}
            >
              <ShieldCheck aria-hidden="true" size={22} />
              <div>
                <h2>{data.readinessNote.title}</h2>
                <p>{data.readinessNote.description}</p>
              </div>
            </section>

            {data.featureNotes.map((note) => {
              const Icon = featureIconMap[note.icon] ?? Camera;
              return (
                <section className="prep-note" key={note.id}>
                  <Icon aria-hidden="true" size={22} />
                  <div>
                    <h2>{note.title}</h2>
                    <p>{note.description}</p>
                  </div>
                </section>
              );
            })}

            {data.preSessionChecks.length > 0 && (
              <section className="prep-checks">
                <h2>{t("beforeYouBegin")}</h2>
                {data.preSessionChecks.map((check, i) => (
                  <p key={i}>
                    <CheckCircle2 aria-hidden="true" size={17} /> {check}
                  </p>
                ))}
              </section>
            )}
          </aside>
        </div>
      </div>

      <div className="pt-2">
        {isAdjusting ? (
          <div className="w-full flex items-center justify-center gap-2.5 py-4 px-6 rounded-[var(--radius-card)] bg-[var(--color-action-soft)] border border-[color-mix(in_srgb,var(--color-action)_25%,transparent)] text-[var(--color-text)] font-semibold text-sm shadow-xs">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--color-action)] opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[var(--color-action)]" />
            </span>
            <span>{t("recalibrating")}</span>
          </div>
        ) : (
          <Link
            className={buttonVariants({ size: "large", variant: "primary", className: "w-full" })}
            href={data.startWorkoutHref}
            transitionTypes={NAV_FORWARD}
          >
            {t("beginSession")}
            <ArrowRight aria-hidden="true" size={18} />
          </Link>
        )}
      </div>
    </>
  );
}
