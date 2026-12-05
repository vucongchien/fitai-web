"use client";
import { AlertCircle, Camera, CheckCircle2, Dumbbell, Play, X } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { LiveExercise } from "@/features/workout/model/live-session.types";

function instructionSteps(steps: readonly string[]): string[] {
  return steps.map((step) => step.trim()).filter(Boolean);
}

export function InstructionsSheet({
  exercise,
  onClose,
  onWatchVideo,
}: {
  exercise: LiveExercise;
  onClose: () => void;
  onWatchVideo?: () => void;
}) {
  const t = useTranslations("common.liveUi");
  const [isClosing, setIsClosing] = useState(false);

  const handleClose = () => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      onClose();
    }, 220);
  };

  const steps = instructionSteps(exercise.instructions);

  return (
    <div
      aria-label={`How to do ${exercise.name}`}
      className={`live-sheet ${isClosing ? "live-sheet--closing" : ""} cursor-pointer`}
      role="dialog"
      onClick={handleClose}
    >
      <div className="live-sheet__panel cursor-default" onClick={(e) => e.stopPropagation()}>
        <header className="live-sheet__header">
          <div>
            <p className="utility-label">{t("howToDoIt")}</p>
            <h2>{exercise.name}</h2>
          </div>
          <div className="flex items-center gap-2">
            {onWatchVideo && exercise.videoUrl ? (
              <button
                aria-label={t("watchTutorial")}
                className="live-media__control"
                onClick={() => {
                  handleClose();
                  onWatchVideo();
                }}
                title={t("watchDemo")}
                type="button"
              >
                <Play aria-hidden="true" size={18} />
              </button>
            ) : null}
            <button
              aria-label={t("close")}
              className="workout-close"
              onClick={handleClose}
              type="button"
            >
              <X aria-hidden="true" size={19} />
            </button>
          </div>
        </header>

        <div className="live-sheet__body">
          {exercise.images.length > 0 ? (
            <div className="detail-thumb">
              <div className="detail-thumb__frames">
                {exercise.images.slice(0, 2).map((src, idx) => (
                  <div className="detail-thumb__frame" key={src}>
                    <Image
                      alt={`${exercise.name} – ${idx === 0 ? "start" : "end"} position`}
                      className="detail-thumb__img object-contain bg-[var(--color-surface-subtle)]"
                      fill
                      priority={idx === 0}
                      sizes="(max-width: 640px) 50vw, 240px"
                      src={src}
                      unoptimized={src.endsWith(".gif")}
                    />
                  </div>
                ))}
              </div>
              {exercise.hasAiSupported ? (
                <span className="ex-card__ai" aria-label={t("aiFormTracking")}>
                  <Camera size={11} strokeWidth={2} />
                  AI
                </span>
              ) : null}
            </div>
          ) : (
            <div className="detail-thumb">
              <div className="detail-thumb__fallback">
                <Dumbbell size={40} strokeWidth={1.2} />
              </div>
            </div>
          )}
          {steps.length > 1 ? (
            <div className="detail-section">
              <h3>{t("executionSteps")}</h3>
              <ol className="flex flex-col gap-3 p-0 my-3 mb-5 list-none">
                {steps.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex gap-3.5 items-start bg-[var(--color-surface-subtle)] px-4 py-3.5 rounded-[var(--radius-card)] border border-[var(--color-border)]"
                  >
                    <span className="min-w-[26px] h-[26px] rounded-full bg-[var(--color-action)] text-[var(--color-action-contrast)] font-bold text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <p className="m-0 text-sm leading-relaxed text-[var(--color-text)] font-medium">
                      {step}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          ) : steps.length === 1 ? (
            <p className="detail-body">{steps[0]}</p>
          ) : null}

          {exercise.notes ? (
            <section className="detail-section">
              <h3>{t("coachNote")}</h3>
              <p className="detail-body">{exercise.notes}</p>
            </section>
          ) : null}

          {exercise.breathingCue ? (
            <section className="detail-section">
              <h3>{t("breathing")}</h3>
              <p className="detail-body">{exercise.breathingCue}</p>
            </section>
          ) : null}

          {exercise.formCues.length > 0 ? (
            <section className="detail-section">
              <h3>{t("formCues")}</h3>
              <ul className="cue-list">
                {exercise.formCues.map((cue) => (
                  <li key={cue}>
                    <CheckCircle2 aria-hidden="true" size={16} />
                    <span>{cue}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {exercise.commonMistakes.length > 0 ? (
            <section className="detail-section">
              <h3>{t("commonMistakes")}</h3>
              <ul className="cue-list cue-list--warn">
                {exercise.commonMistakes.map((mistake) => (
                  <li key={mistake}>
                    <AlertCircle aria-hidden="true" size={16} />
                    <span>{mistake}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
