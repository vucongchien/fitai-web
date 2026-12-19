"use client";

import { ArrowRight, Camera, Clock, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";

import type { FeaturedExerciseItem } from "@/features/home/model/home-page.types";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

interface ExerciseShowcaseSectionProps {
  exercises: FeaturedExerciseItem[];
}

function isUuid(str?: string): boolean {
  if (!str) {
    return false;
  }
  const trimmed = str.trim();
  return (
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(trimmed) ||
    /^[0-9a-fA-F-]{24,}$/.test(trimmed)
  );
}

function cleanLabel(val?: string, fallback: string = ""): string {
  if (!val || isUuid(val)) {
    return fallback;
  }
  return val;
}

export function ExerciseShowcaseSection({ exercises }: ExerciseShowcaseSectionProps) {
  const t = useTranslations("home.exercises");

  if (!exercises || exercises.length === 0) {
    return null;
  }

  return (
    <section className="content-section exercise-showcase-section">
      <div className="content-section__header exercise-showcase-header">
        <h2>{t("title")}</h2>
        <Link
          aria-label={t("seeAllAria")}
          className="exercise-showcase-link"
          href="/search"
          prefetch
          transitionTypes={NAV_FORWARD}
        >
          <span>{t("seeAll")}</span>
          <ArrowRight aria-hidden="true" size={14} />
        </Link>
      </div>

      <div className="exercise-card-grid">
        {exercises.map((ex) => {
          const groupLabel = cleanLabel(ex.muscleGroup, t("fullBody"));
          const equipmentLabel = cleanLabel(ex.equipment, "");

          return (
            <div className="exercise-showcase-card" key={ex.id}>
              <div className="exercise-showcase-card__media">
                {ex.imageUrl ? (
                  <Image
                    alt={ex.name}
                    className="exercise-showcase-card__img"
                    fill
                    sizes="(max-width: 640px) 100vw, 320px"
                    src={ex.imageUrl}
                  />
                ) : (
                  <div className="exercise-showcase-card__fallback-img" />
                )}
                <div className="exercise-showcase-card__overlay" />

                <div className="exercise-showcase-card__duration">
                  <Clock size={11} />
                  <span>{t("durationMins", { mins: ex.durationMins })}</span>
                </div>
              </div>

              <div className="exercise-showcase-card__body">
                <div className="exercise-showcase-card__header-row">
                  {groupLabel && <span className="exercise-showcase-card__tag">{groupLabel}</span>}
                  {ex.hasAiSupported ? (
                    <span
                      className="exercise-showcase-card__ai-badge"
                      aria-label={t("aiTrackingAria")}
                    >
                      <Camera size={11} strokeWidth={2} />
                      AI
                    </span>
                  ) : null}
                </div>

                <Link
                  className="exercise-showcase-card__title"
                  href={`/search/exercises/${encodeURIComponent(ex.id)}`}
                  transitionTypes={NAV_FORWARD}
                >
                  <h3>{ex.name}</h3>
                </Link>

                <div className="exercise-showcase-card__meta">
                  {equipmentLabel ? <span>{equipmentLabel}</span> : <span />}
                  {ex.prescription ? <span className="font-mono">{ex.prescription}</span> : null}
                </div>

                <div className="exercise-showcase-card__actions">
                  <a
                    className="exercise-showcase-card__add-btn"
                    href={
                      ex.prescription
                        ? `/workouts/adhoc?exerciseId=${encodeURIComponent(ex.id)}&name=${encodeURIComponent(ex.name)}&prescription=${encodeURIComponent(ex.prescription)}`
                        : `/workouts/adhoc?exerciseId=${encodeURIComponent(ex.id)}&name=${encodeURIComponent(ex.name)}`
                    }
                  >
                    <Play fill="currentColor" size={12} />
                    <span>{t("startExercise")}</span>
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
