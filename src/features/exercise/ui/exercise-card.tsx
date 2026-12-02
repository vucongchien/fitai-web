import { Camera, Clock, Dumbbell } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { exerciseMetaLine } from "@/features/exercise/domain/exercise";
import type { ExerciseSummary } from "@/features/exercise/domain/exercise";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

export interface ExerciseCardLabels {
  fallbackMeta?: string;
  openAria?: (name: string) => string;
  aiTrackingAria?: string;
  restSeconds?: (seconds: number) => string;
}

interface ExerciseCardProps {
  exercise: ExerciseSummary;
  labels?: ExerciseCardLabels;
}

export function ExerciseCard({ exercise, labels }: ExerciseCardProps) {
  const metaText = exerciseMetaLine(exercise) || labels?.fallbackMeta || "Movement";
  const thumbnail = exercise.images[0];
  const openAria = labels?.openAria ? labels.openAria(exercise.name) : `Open ${exercise.name}`;
  const aiTrackingAria = labels?.aiTrackingAria ?? "AI form tracking";

  return (
    <Link
      aria-label={openAria}
      className="ex-card"
      href={`/search/exercises/${exercise.id}`}
      transitionTypes={NAV_FORWARD}
    >
      <div className="ex-card__thumb">
        {thumbnail ? (
          <Image
            alt={exercise.name}
            className="ex-card__img"
            fill
            sizes="(max-width: 640px) 100vw, 320px"
            src={thumbnail}
          />
        ) : (
          <div className="ex-card__icon-fallback">
            <Dumbbell size={32} strokeWidth={1.3} />
          </div>
        )}

        {exercise.hasAiSupported ? (
          <span className="ex-card__ai" aria-label={aiTrackingAria}>
            <Camera size={11} strokeWidth={2} />
            AI
          </span>
        ) : null}
      </div>

      <div className="ex-card__body">
        <h4 className="ex-card__title">{exercise.name}</h4>
        <p className="ex-card__meta">{metaText}</p>

        <div className="ex-card__chips">
          {exercise.defaultRestSeconds ? (
            <span className="chip chip--subtle">
              <Clock size={10} />
              {labels?.restSeconds
                ? labels.restSeconds(exercise.defaultRestSeconds)
                : `${exercise.defaultRestSeconds}s rest`}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
